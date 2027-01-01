"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";

type NodeModuleType =
  | "SEND_MESSAGE"
  | "WHATSAPP_TEMPLATE"
  | "ASK_QUESTION"
  | "LOCATION_REQUEST"
  | "QUESTION_BUTTON"
  | "ACTION_BUTTON"
  | "WEBHOOK_CONFIG"
  | "MULTI_LIST"
  | "DYNAMIC_LIST"
  | "GOOGLE_SHEET_REPORT"
  | "AGENT_NOTIFICATION"
  | "DELAY"
  | "SEND_FLOW_MESSAGE"
  | "SEND_CAROUSEL"
  | "GOOGLE_CALENDAR_BOOKING"
  | "CATALOG_MESSAGE";

interface ButtonOption {
  id: string;
  title: string;
  nextNodeKey?: string;
}

interface ListRowOption {
  id: string;
  title: string;
  description?: string;
  nextNodeKey?: string;
}

interface ListSectionOption {
  title: string;
  rows: ListRowOption[];
}

interface CarouselCardItem {
  id: string;
  mediaUrl: string;
  bodyText: string;
  buttonId: string;
  buttonTitle: string;
  buttonUrl?: string;
  nextNodeKey?: string;
}

interface FlowEdgeConnection {
  id: string;
  fromKey: string;
  toKey: string;
}

interface BuilderNodeItem {
  id?: string;
  nodeKey: string;
  title: string;
  messageType: NodeModuleType | string;
  bodyText: string;
  headerText?: string;
  footerText?: string;
  mediaUrl?: string;
  mediaId?: string;
  mediaType?: string;
  mediaName?: string;
  optionsJson?: string;
  actionJson?: string;
  flowId?: string;
  nextNodeKey?: string | null;
  posX: number;
  posY: number;
  parentKey?: string | null;
  sortOrder: number;
}

interface ChatbotFlowItem {
  id: string;
  userId: string;
  wabaAccountId?: string | null;
  phoneNumberId?: string | null;
  channelNumber?: string | null;
  createdAt?: string;
  updatedAt?: string;
  name: string;
  mode: string;
  builderTier: string;
  triggerType: string;
  keywords?: string | null;
  isActive: boolean;
  isPublished: boolean;
  version?: number;
  defaultTimeoutMins?: number;
  fallbackNodeKey?: string | null;
  testPhoneNumber?: string | null;
  variablesJson?: string | null;
  canvasJson?: string | null;
  nodes: BuilderNodeItem[];
}

interface WabaOption {
  id: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhone: string;
  displayName?: string | null;
}

interface AccountTemplateOption {
  id: string;
  name: string;
  language: string;
  category?: string | null;
  status: string;
  headerType?: string | null;
  headerText?: string | null;
  bodyText: string;
  footerText?: string | null;
  buttons?: any;
  components?: any;
  wabaId?: string | null;
}

interface AccountWhatsAppFlowOption {
  id: string;
  name: string;
  metaFlowId?: string | null;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  status: string;
  screens?: string[];
}

interface AccountCatalogOption {
  id: string;
  name: string;
  productCount?: number;
}

const MODULE_CATALOG: {
  type: NodeModuleType;
  label: string;
  category: string;
  icon: string;
  desc: string;
}[] = [
  {
    type: "SEND_MESSAGE",
    label: "SEND A MESSAGE",
    category: "Messages & Media",
    icon: "💬",
    desc: "Text, Image, Video, Document ya Audio with {{variables}}",
  },
  {
    type: "WHATSAPP_TEMPLATE",
    label: "WHATSAPP TEMPLATE",
    category: "Messages & Media",
    icon: "📄",
    desc: "Approved Meta template with variable mapping",
  },
  {
    type: "ASK_QUESTION",
    label: "ASK A QUESTION MESSAGE",
    category: "Collect Input",
    icon: "❓",
    desc: "Full Meta validators + custom retry/error message & variable save",
  },
  {
    type: "LOCATION_REQUEST",
    label: "LOCATION REQUEST",
    category: "Collect Input",
    icon: "📍",
    desc: "Customer se live location (lat/lng/address) mangwayein",
  },
  {
    type: "QUESTION_BUTTON",
    label: "QUESTION BUTTON MESSAGE",
    category: "Interactive Menus",
    icon: "🔘",
    desc: "Up to 3 quick reply buttons with separate next steps",
  },
  {
    type: "ACTION_BUTTON",
    label: "ACTION BUTTON",
    category: "Interactive Menus",
    icon: "👆",
    desc: "Interactive CTA with URL Button or Call Button",
  },
  {
    type: "WEBHOOK_CONFIG",
    label: "WEBHOOK CONFIG",
    category: "API & Integrations",
    icon: "🔗",
    desc: "External REST API call, cache duration & JSON response save",
  },
  {
    type: "MULTI_LIST",
    label: "MULTI LIST",
    category: "Interactive Menus",
    icon: "📋",
    desc: "Interactive list menu (sections & rows) with routing",
  },
  {
    type: "DYNAMIC_LIST",
    label: "DYNAMIC LIST",
    category: "Interactive Menus",
    icon: "⚡",
    desc: "API/variable JSON array se list options auto-generate karein",
  },
  {
    type: "GOOGLE_SHEET_REPORT",
    label: "GOOGLE SHEET REPORT",
    category: "API & Integrations",
    icon: "📊",
    desc: "Leads & flow data ko sheet/webhook mein direct bhejein",
  },
  {
    type: "AGENT_NOTIFICATION",
    label: "AGENT NOTIFICATION",
    category: "Handover & Timing",
    icon: "🎧",
    desc: "Send notifications to agents via Email or WhatsApp",
  },
  {
    type: "SEND_FLOW_MESSAGE",
    label: "SEND FLOW MESSAGE",
    category: "Interactive Menus",
    icon: "📲",
    desc: "Native WhatsApp Flow form open karein & fields capture karein",
  },
  {
    type: "DELAY",
    label: "DELAY",
    category: "Handover & Timing",
    icon: "⏱️",
    desc: "Seconds ka delay set karein",
  },
  {
    type: "SEND_CAROUSEL",
    label: "SEND CAROUSEL MESSAGE",
    category: "Messages & Media",
    icon: "🎠",
    desc: "Multiple product/offer cards with buttons",
  },
  {
    type: "GOOGLE_CALENDAR_BOOKING",
    label: "GOOGLE CALENDAR BOOKING",
    category: "API & Integrations",
    icon: "📅",
    desc: "Direct appointment / slot booking webhook & event setup",
  },
  {
    type: "CATALOG_MESSAGE",
    label: "CATALOG MESSAGE",
    category: "Messages & Media",
    icon: "🛍️",
    desc: "Full catalog, single product ya multi-product message",
  },
];

const SYSTEM_VARIABLES = [
  { label: "sender_number", token: "{{sender_number}}" },
  { label: "wabaid", token: "{{wabaid}}" },
  { label: "profilename", token: "{{profilename}}" },
  { label: "received_at", token: "{{received_at}}" },
  { label: "current_date", token: "{{current_date}}" },
  { label: "current_time", token: "{{current_time}}" },
  { label: "current_today", token: "{{current_today}}" },
  { label: "name", token: "{{name}}" },
  { label: "phone", token: "{{phone}}" },
];

const INITIAL_TRIGGER_POS = { x: 85, y: 215 };
const TRIGGER_WIDTH = 225;
const TRIGGER_HEIGHT = 138;
const NODE_WIDTH = 235;
const NODE_HEIGHT = 64;
const LAST_FLOW_STORAGE_KEY = "fortius_chatbot_builder_active_flow_id";

function getChannelDisplayValue(acc: Partial<WabaOption>): string {
  return String(
    acc.displayPhone || acc.phoneNumberId || acc.wabaId || ""
  ).trim();
}

function getChannelOptionLabel(acc: Partial<WabaOption>): string {
  const main = getChannelDisplayValue(acc);
  const extra = [
    acc.displayName,
    acc.phoneNumberId && acc.displayPhone ? `ID: ${acc.phoneNumberId}` : "",
  ]
    .filter(Boolean)
    .join(" • ");
  return extra ? `${main} (${extra})` : main;
}

function parseJsonObject<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function extractPlaceholderKeys(text: string): string[] {
  if (!text) return [];
  const matches = Array.from(text.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g));
  return Array.from(new Set(matches.map((m) => String(m[1]).trim())));
}

function hasTemplateVariables(tpl: AccountTemplateOption): boolean {
  const combined = [
    tpl.headerText || "",
    tpl.bodyText || "",
    tpl.footerText || "",
    tpl.components ? JSON.stringify(tpl.components) : "",
    tpl.buttons ? JSON.stringify(tpl.buttons) : "",
  ].join(" ");
  return /\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(combined);
}

function syncFlowIdToUrlAndStorage(flowId: string) {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    window.localStorage.removeItem(LAST_FLOW_STORAGE_KEY);
    if (flowId) {
      url.searchParams.set("flowId", flowId);
    } else {
      url.searchParams.delete("flowId");
      url.searchParams.delete("id");
    }
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  } catch {
    // ignore history errors
  }
}

function readPersistedFlowId(): string {
  if (typeof window === "undefined") return "";
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get("flowId") || params.get("id") || "").trim();
  } catch {
    return "";
  }
}

function buildRuntimeVariables(params: {
  customerPhone: string;
  customerName: string;
  wabaId?: string;
  phoneNumberId?: string;
}) {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toTimeString().slice(0, 8);
  const dayName = now.toLocaleDateString("en-US", { weekday: "long" });
  const profileName = (params.customerName || "Customer").trim();
  const phoneClean = (params.customerPhone || "").replace(/\D/g, "");

  return {
    sender_number: phoneClean,
    phone: phoneClean,
    wabaid: params.wabaId || "",
    phone_number_id: params.phoneNumberId || "",
    profilename: profileName,
    profile_name: profileName,
    name: profileName,
    received_at: now.toISOString(),
    current_date: dateStr,
    current_time: timeStr,
    current_today: dayName,
  };
}

function renderTemplateText(template: string, vars: Record<string, string>): string {
  if (!template) return "";
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    const normalized = String(key || "").trim().toLowerCase();
    return vars[normalized] !== undefined ? vars[normalized] : match;
  });
}

function extractEdgesFromFlow(
  canvasJson: string | null | undefined,
  loadedNodes: BuilderNodeItem[]
): FlowEdgeConnection[] {
  const parsedCanvas = parseJsonObject<Record<string, any>>(canvasJson, {});
  const rawEdges = Array.isArray(parsedCanvas.connections)
    ? parsedCanvas.connections
    : [];

  const validKeys = new Set<string>(["trigger", ...loadedNodes.map((n) => n.nodeKey)]);
  const edges: FlowEdgeConnection[] = [];
  const seen = new Set<string>();

  for (const item of rawEdges) {
    const fromKey = String(item?.fromKey || "").trim();
    const toKey = String(item?.toKey || "").trim();
    if (!fromKey || !toKey || fromKey === toKey) continue;
    if (!validKeys.has(fromKey) || !validKeys.has(toKey)) continue;
    const pairId = `${fromKey}__${toKey}`;
    if (seen.has(pairId)) continue;
    seen.add(pairId);
    edges.push({
      id: String(item?.id || pairId),
      fromKey,
      toKey,
    });
  }

  if (edges.length > 0) return edges;

  if (loadedNodes.length > 0) {
    edges.push({
      id: `trigger__${loadedNodes[0].nodeKey}`,
      fromKey: "trigger",
      toKey: loadedNodes[0].nodeKey,
    });
  }

  for (let i = 0; i < loadedNodes.length; i++) {
    const n = loadedNodes[i];
    const targetKey = n.nextNodeKey || loadedNodes[i + 1]?.nodeKey || "";
    if (targetKey && targetKey !== n.nodeKey && validKeys.has(targetKey)) {
      const pairId = `${n.nodeKey}__${targetKey}`;
      if (!seen.has(pairId)) {
        seen.add(pairId);
        edges.push({ id: pairId, fromKey: n.nodeKey, toKey: targetKey });
      }
    }
  }

  return edges;
}

function syncNextNodeKeysWithEdges(
  nodeList: BuilderNodeItem[],
  edgeList: FlowEdgeConnection[]
): BuilderNodeItem[] {
  return nodeList.map((n) => {
    const outgoing = edgeList.filter((e) => e.fromKey === n.nodeKey);
    return {
      ...n,
      nextNodeKey: outgoing[0]?.toKey || null,
    };
  });
}

function createDefaultNode(
  type: NodeModuleType,
  index: number,
  prevKey?: string | null
): BuilderNodeItem {
  const nodeKey = `step_${Date.now()}_${index + 1}`;
  const mod = MODULE_CATALOG.find((m) => m.type === type);

  const defaultOptions =
    type === "QUESTION_BUTTON"
      ? {
          buttons: [
            { id: "opt_1", title: "Option 1", nextNodeKey: "" },
            { id: "opt_2", title: "Option 2", nextNodeKey: "" },
          ],
        }
      : type === "MULTI_LIST"
      ? {
          buttonText: "Select Option",
          sections: [
            {
              title: "Section 1",
              rows: [
                {
                  id: "row_1",
                  title: "Item 1",
                  description: "Description 1",
                  nextNodeKey: "",
                },
              ],
            },
          ],
        }
      : type === "SEND_CAROUSEL"
      ? {
          cards: [
            {
              id: "card_1",
              mediaUrl: "",
              bodyText: "Featured Offer 1",
              buttonId: "card_1_btn",
              buttonTitle: "Select",
              buttonUrl: "",
              nextNodeKey: "",
            },
            {
              id: "card_2",
              mediaUrl: "",
              bodyText: "Featured Offer 2",
              buttonId: "card_2_btn",
              buttonTitle: "Select",
              buttonUrl: "",
              nextNodeKey: "",
            },
          ],
        }
      : {};

  const defaultAction =
    type === "WHATSAPP_TEMPLATE"
      ? {
          templateFilterMode: "WITH_VARIABLES",
          templateId: "",
          templateName: "",
          language: "en_US",
          headerMediaUrl: "",
          variableMapping: {},
        }
      : type === "ACTION_BUTTON"
      ? {
          mediaKind: "none",
          ctaType: "URL",
          urlButtonText: "",
          urlButtonLink: "",
          callButtonText: "",
          callPhoneNumber: "",
        }
      : type === "ASK_QUESTION"
      ? {
          mediaKind: "none",
          validationType: "TEXT",
          customRange: "",
          saveAsVariable: "user_answer",
          retryMessage: "Please enter a valid response.",
        }
      : type === "LOCATION_REQUEST"
      ? {
          mediaKind: "none",
          validationType: "LOCATION",
          saveAsVariable: "customer_location",
          retryMessage: "Please share your live location.",
        }
      : type === "WEBHOOK_CONFIG"
      ? {
          mediaKind: "none",
          method: "POST",
          url: "https://api.example.com/webhook",
          headersJson: JSON.stringify({ "Content-Type": "application/json" }),
          bodyJson: JSON.stringify({
            sender: "%sender%",
            waba_num: "%waba_number%",
            profilename: "%profile_name%",
            text: "%text_message%",
          }),
          reuseResponse: false,
          cacheDuration: "15 minutes",
          responseVariable: "api_response",
          extractPath: "",
          extractAs: "",
          successNodeKey: "",
          failedNodeKey: "",
        }
      : type === "MULTI_LIST"
      ? {
          mediaKind: "none",
          validationType: "TEXT",
          saveAsVariable: "user_answer",
          retryMessage: "Please select a valid option.",
        }
      : type === "DYNAMIC_LIST"
      ? {
          mediaKind: "none",
          buttonText: "View Options",
          enablePagination: false,
          numSections: 1,
          rowsPerSection: 1,
          sourcePath: "api_response",
          sectionTitle: "Options",
          sectionTitleKey: "section_title",
          idKey: "id",
          titleKey: "title",
          descKey: "description",
          validationType: "TEXT",
          saveAsVariable: "selected_item",
          retryMessage: "Please select a valid option.",
        }
      : type === "SEND_CAROUSEL"
      ? {
          mediaKind: "none",
          headerMediaType: "image",
          buttonType: "1 Quick Reply",
          saveCardIndexVariable: "selected_card",
          retryMessage: "Please select a valid card.",
        }
      : type === "CATALOG_MESSAGE"
      ? {
          mediaKind: "none",
          catalogMessageType: "FULL_CATALOG",
          catalogSelectionMode: "DROPDOWN",
          catalogId: "",
          productRetailerId: "",
          validationType: "TEXT",
          saveAsVariable: "catalog_selection",
          retryMessage: "Please select a valid item.",
        }
      : type === "SEND_FLOW_MESSAGE"
      ? {
          mediaKind: "none",
          flowId: "",
          metaFlowId: "",
          screenId: "FIRST_SCREEN",
          ctaText: "Open Form",
          validationType: "TEXT",
          saveAsVariable: "flow_data",
          retryMessage: "Please complete the form.",
        }
      : type === "DELAY"
      ? { delayValue: 5, delayUnit: "SECONDS", seconds: 5 }
      : type === "GOOGLE_SHEET_REPORT"
      ? {
          mediaKind: "none",
          spreadsheetId: "",
          sheetName: "Sheet1",
          columnsCsv: "name, phone, email, requirement",
          webhookUrl: "",
        }
      : type === "GOOGLE_CALENDAR_BOOKING"
      ? {
          mediaKind: "none",
          bookingMode: "EVENT",
          eventTitle: "Demo Call with {{customer_name}}",
          dateValue: "{{current_date}}",
          timeValue: "{{booking_time}}",
          attendeeValue: "{{customer_phone}}",
          webhookUrl: "",
        }
      : type === "AGENT_NOTIFICATION"
      ? {
          mediaKind: "none",
          providerType: "EMAIL",
          fromEmail: "",
          recipientEmail: "",
          ccEmail: "",
          emailSubject: "",
          emailBody: "",
          agentPhone: "",
        }
      : { mediaKind: "none" };

  return {
    nodeKey,
    title:
      type === "SEND_MESSAGE"
        ? "Message"
        : type === "ACTION_BUTTON"
        ? "Action Button"
        : type === "GOOGLE_SHEET_REPORT"
        ? "Google Sheet"
        : type === "GOOGLE_CALENDAR_BOOKING"
        ? "Google Calendar"
        : type === "DELAY"
        ? "Delay"
        : mod?.label || `Step ${index + 1}`,
    messageType: type,
    bodyText: "",
    headerText: "",
    footerText: "",
    mediaUrl: "",
    mediaId: "",
    mediaType: "image",
    mediaName: "",
    optionsJson: JSON.stringify(defaultOptions),
    actionJson: JSON.stringify(defaultAction),
    flowId: "",
    nextNodeKey: null,
    posX: 435 + index * 270,
    posY: 165 + (index % 2) * 185,
    parentKey: prevKey || "trigger",
    sortOrder: index,
  };
}

export default function ChatbotBuilderPage() {
  const [flows, setFlows] = useState<ChatbotFlowItem[]>([]);
  const [wabaAccounts, setWabaAccounts] = useState<WabaOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [accountTemplates, setAccountTemplates] = useState<AccountTemplateOption[]>([]);
  const [accountWhatsAppFlows, setAccountWhatsAppFlows] = useState<
    AccountWhatsAppFlowOption[]
  >([]);
  const [accountCatalogs, setAccountCatalogs] = useState<AccountCatalogOption[]>([]);
  const [accountSenderEmails, setAccountSenderEmails] = useState<string[]>([]);
  const [loadingBuilderOptions, setLoadingBuilderOptions] = useState<boolean>(false);

  const [screenView, setScreenView] = useState<"LIST" | "CANVAS">("LIST");

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");

  const [flowModalOpen, setFlowModalOpen] = useState<boolean>(false);
  const [flowModalEditingId, setFlowModalEditingId] = useState<string | null>(null);
  const [modalBotName, setModalBotName] = useState<string>("");
  const [modalChannelNumber, setModalChannelNumber] = useState<string>("");
  const [modalWabaId, setModalWabaId] = useState<string>("");
  const [modalPhoneNumberId, setModalPhoneNumberId] = useState<string>("");
  const [modalActive, setModalActive] = useState<boolean>(true);

  const [relaunchTargetFlow, setRelaunchTargetFlow] = useState<ChatbotFlowItem | null>(
    null
  );
  const [deleteTargetFlow, setDeleteTargetFlow] = useState<ChatbotFlowItem | null>(null);

  const [triggerDrawerOpen, setTriggerDrawerOpen] = useState<boolean>(false);
  const [newKeywordDraft, setNewKeywordDraft] = useState<string>("");
  const [newCustomVarKey, setNewCustomVarKey] = useState<string>("");
  const [newCustomVarVal, setNewCustomVarVal] = useState<string>("");
  const [quickRowStepTarget, setQuickRowStepTarget] = useState<{
    sIdx: number;
    rIdx: number;
  } | null>(null);
  const [quickRowStepTitle, setQuickRowStepTitle] = useState<string>("");
  const [quickRowStepBody, setQuickRowStepBody] = useState<string>("");
  const [nodeMenuAnchorKey, setNodeMenuAnchorKey] = useState<string | null>(null);
  const [editNodeDrawerKey, setEditNodeDrawerKey] = useState<string | null>(null);
  const [deleteNodeConfirm, setDeleteNodeConfirm] = useState<{
    nodeKey: string;
    title: string;
  } | null>(null);
  const [testDrawerOpen, setTestDrawerOpen] = useState<boolean>(false);
  const [zoomPercent, setZoomPercent] = useState<number>(100);

  const [activeFlowId, setActiveFlowId] = useState<string>("");
  const [flowName, setFlowName] = useState<string>("");
  const [selectedWabaId, setSelectedWabaId] = useState<string>("");
  const [selectedPhoneNumberId, setSelectedPhoneNumberId] = useState<string>("");
  const [selectedChannelNumber, setSelectedChannelNumber] = useState<string>("");
  const [triggerType, setTriggerType] = useState<string>("CONTAINS");
  const [keywords, setKeywords] = useState<string>("");
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isPublished, setIsPublished] = useState<boolean>(false);
  const [defaultTimeoutMins, setDefaultTimeoutMins] = useState<number>(30);
  const [testPhoneNumber, setTestPhoneNumber] = useState<string>("");

  const [triggerPos, setTriggerPos] = useState<{ x: number; y: number }>(
    INITIAL_TRIGGER_POS
  );
  const [nodes, setNodes] = useState<BuilderNodeItem[]>([]);
  const [edges, setEdges] = useState<FlowEdgeConnection[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string>("");

  const canvasSurfaceRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    targetKey: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  const [connectingFromKey, setConnectingFromKey] = useState<string | null>(null);
  const [pointerCanvasPos, setPointerCanvasPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [hoverTargetKey, setHoverTargetKey] = useState<string | null>(null);
  const hoverTargetRef = useRef<string | null>(null);
  const connectStartClientRef = useRef<{ x: number; y: number } | null>(null);

  const [uploadingMedia, setUploadingMedia] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const agentBodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [testInputText, setTestInputText] = useState<string>("hi");
  const [testCustomerName, setTestCustomerName] = useState<string>("Customer");
  const [testCustomVarsJson, setTestCustomVarsJson] = useState<string>(
    JSON.stringify(
      {
        api_response: [
          {
            id: "opt_1",
            section_title: "Options",
            title: "Starter Plan",
            description: "1000 msgs/mo",
          },
          {
            id: "opt_2",
            section_title: "Options",
            title: "Growth Plan",
            description: "10000 msgs/mo",
          },
        ],
      },
      null,
      2
    )
  );
  const [testingNow, setTestingNow] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [executionLogs, setExecutionLogs] = useState<any[]>([]);

  const didInitialLoad = useRef(false);

  const cardBase =
    "bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

  const fetchLogs = useCallback(async (flowId: string) => {
    if (!flowId) return;
    try {
      const res = await fetch(
        `/api/automation/chatbot-flows/test?flowId=${encodeURIComponent(flowId)}`,
        { cache: "no-store", credentials: "include" }
      );
      const data = await res.json();
      if (data?.success && Array.isArray(data.logs)) {
        setExecutionLogs(data.logs);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchAccountBuilderOptions = useCallback(
    async (params: { wabaId?: string; phoneNumberId?: string }) => {
      setLoadingBuilderOptions(true);
      try {
        const qs = new URLSearchParams();
        if (params.wabaId) qs.set("wabaId", params.wabaId);
        if (params.phoneNumberId) qs.set("phoneNumberId", params.phoneNumberId);
        qs.set("publishedOnly", "true");

        const res = await fetch(
          `/api/automation/builder-options?${qs.toString()}`,
          {
            cache: "no-store",
            credentials: "include",
          }
        );
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.success) {
          setAccountTemplates(
            Array.isArray(data.templates) ? data.templates : []
          );
          setAccountWhatsAppFlows(
            Array.isArray(data.flows) ? data.flows : []
          );
          setAccountCatalogs(
            Array.isArray(data.catalogs) ? data.catalogs : []
          );
          setAccountSenderEmails(
            Array.isArray(data.senderEmails) ? data.senderEmails : []
          );
        }
      } catch {
        // ignore network errors
      } finally {
        setLoadingBuilderOptions(false);
      }
    },
    []
  );

  useEffect(() => {
    if (screenView !== "CANVAS") return;
    fetchAccountBuilderOptions({
      wabaId: selectedWabaId,
      phoneNumberId: selectedPhoneNumberId,
    });
  }, [
    screenView,
    selectedWabaId,
    selectedPhoneNumberId,
    fetchAccountBuilderOptions,
  ]);

  const hydrateFlowNodes = useCallback((rawNodes: any[]): BuilderNodeItem[] => {
    if (!Array.isArray(rawNodes)) return [];
    return rawNodes.map((n, idx) => {
      const actionObj = parseJsonObject<Record<string, any>>(n.actionJson, {});
      const optsObj = parseJsonObject<Record<string, any>>(n.optionsJson, {});
      return {
        ...n,
        footerText: n.footerText || actionObj.footerText || "",
        mediaId: n.mediaId || actionObj.mediaId || optsObj.mediaId || "",
        posX: Number(n.posX ?? 435 + idx * 270),
        posY: Number(n.posY ?? 165 + (idx % 2) * 185),
        sortOrder: Number(n.sortOrder ?? idx),
      };
    });
  }, []);

  const applyFlowToEditor = useCallback(
    (flow: ChatbotFlowItem, openCanvas = false) => {
      setActiveFlowId(flow.id);
      syncFlowIdToUrlAndStorage(flow.id);
      setFlowName(flow.name);
      setSelectedWabaId(flow.wabaAccountId || "");
      setSelectedPhoneNumberId(flow.phoneNumberId || "");
      setSelectedChannelNumber(flow.channelNumber || "");
      setTriggerType(flow.triggerType || "CONTAINS");
      setKeywords(flow.keywords || "");
      setIsActive(Boolean(flow.isActive));
      setIsPublished(Boolean(flow.isPublished));
      setDefaultTimeoutMins(Number(flow.defaultTimeoutMins || 30));
      setTestPhoneNumber(flow.testPhoneNumber || "");

      const parsedCanvas = parseJsonObject<Record<string, any>>(flow.canvasJson, {});
      if (
        parsedCanvas.triggerPos &&
        typeof parsedCanvas.triggerPos.x === "number" &&
        typeof parsedCanvas.triggerPos.y === "number"
      ) {
        setTriggerPos({
          x: parsedCanvas.triggerPos.x,
          y: parsedCanvas.triggerPos.y,
        });
      } else {
        setTriggerPos(INITIAL_TRIGGER_POS);
      }

      const loadedNodes = hydrateFlowNodes(flow.nodes || []);
      const loadedEdges = extractEdgesFromFlow(flow.canvasJson, loadedNodes);
      setNodes(syncNextNodeKeysWithEdges(loadedNodes, loadedEdges));
      setEdges(loadedEdges);
      setSelectedEdgeId(null);
      setSelectedNodeKey(loadedNodes[0]?.nodeKey || "");
      setEditNodeDrawerKey(null);
      setQuickRowStepTarget(null);
      setTriggerDrawerOpen(false);
      setNodeMenuAnchorKey(null);
      setConnectingFromKey(null);
      setPointerCanvasPos(null);
      setHoverTargetKey(null);
      hoverTargetRef.current = null;
      setTestResult(null);
      fetchLogs(flow.id);
      if (openCanvas) {
        setScreenView("CANVAS");
      }
    },
    [fetchLogs, hydrateFlowNodes]
  );

  const loadFlowsAndChannels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/automation/chatbot-flows", {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data?.success) {
        const list: ChatbotFlowItem[] = Array.isArray(data.flows) ? data.flows : [];
        const channels: WabaOption[] = Array.isArray(data.wabaAccounts)
          ? data.wabaAccounts
          : [];
        setFlows(list);
        setWabaAccounts(channels);

        if (channels.length > 0) {
          const firstVal = getChannelDisplayValue(channels[0]);
          setSelectedWabaId((prev) => prev || channels[0].wabaId);
          setSelectedPhoneNumberId((prev) => prev || channels[0].phoneNumberId);
          setSelectedChannelNumber((prev) => prev || firstVal);
        }

        const requestedId = readPersistedFlowId();
        const matchedFlow = requestedId
          ? list.find((f) => f.id === requestedId) || null
          : null;

        if (matchedFlow) {
          applyFlowToEditor(matchedFlow, true);
        } else {
          syncFlowIdToUrlAndStorage("");
          setActiveFlowId("");
          setNodes([]);
          setEdges([]);
          setScreenView("LIST");
        }
      }
    } catch (err) {
      console.error("Load flows error:", err);
      setScreenView("LIST");
    } finally {
      setLoading(false);
    }
  }, [applyFlowToEditor]);

  useEffect(() => {
    if (didInitialLoad.current) return;
    didInitialLoad.current = true;
    loadFlowsAndChannels();
  }, [loadFlowsAndChannels]);

  const removeEdgeById = useCallback((edgeId: string) => {
    if (!edgeId) return;
    setEdges((prevEdges) => {
      const nextEdges = prevEdges.filter((e) => e.id !== edgeId);
      setNodes((prevNodes) => syncNextNodeKeysWithEdges(prevNodes, nextEdges));
      return nextEdges;
    });
    setSelectedEdgeId((prev) => (prev === edgeId ? null : prev));
  }, []);

  const addConnectionEdge = useCallback((fromKey: string, toKey: string) => {
    if (!fromKey || !toKey || fromKey === toKey) return;
    const edgeId = `${fromKey}__${toKey}`;
    setEdges((prevEdges) => {
      if (prevEdges.some((e) => e.id === edgeId)) return prevEdges;
      const nextEdges = [...prevEdges, { id: edgeId, fromKey, toKey }];
      setNodes((prevNodes) => syncNextNodeKeysWithEdges(prevNodes, nextEdges));
      return nextEdges;
    });
    setSelectedEdgeId(edgeId);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screenView !== "CANVAS") return;
      if (e.key === "Escape" && connectingFromKey) {
        setConnectingFromKey(null);
        setPointerCanvasPos(null);
        setHoverTargetKey(null);
        hoverTargetRef.current = null;
        return;
      }
      if (!selectedEdgeId) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeEdgeById(selectedEdgeId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEdgeId, connectingFromKey, screenView, removeEdgeById]);

  useEffect(() => {
    if (!connectingFromKey) return;

    const findTargetKeyAtPoint = (clientX: number, clientY: number): string | null => {
      const surface = canvasSurfaceRef.current;
      if (!surface) return null;
      const rect = surface.getBoundingClientRect();
      const scale = zoomPercent / 100;
      const cx = (clientX - rect.left + surface.scrollLeft) / scale;
      const cy = (clientY - rect.top + surface.scrollTop) / scale;

      for (const n of nodes) {
        if (n.nodeKey === connectingFromKey) continue;
        const nx = n.posX ?? 435;
        const ny = n.posY ?? 165;
        if (
          cx >= nx - 20 &&
          cx <= nx + NODE_WIDTH + 20 &&
          cy >= ny - 16 &&
          cy <= ny + NODE_HEIGHT + 16
        ) {
          return n.nodeKey;
        }
      }

      if (connectingFromKey !== "trigger") {
        if (
          cx >= triggerPos.x - 20 &&
          cx <= triggerPos.x + TRIGGER_WIDTH + 20 &&
          cy >= triggerPos.y - 16 &&
          cy <= triggerPos.y + TRIGGER_HEIGHT + 16
        ) {
          return "trigger";
        }
      }

      return null;
    };

    const handleConnectMove = (e: MouseEvent) => {
      const surface = canvasSurfaceRef.current;
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      const scale = zoomPercent / 100;
      const x = (e.clientX - rect.left + surface.scrollLeft) / scale;
      const y = (e.clientY - rect.top + surface.scrollTop) / scale;
      setPointerCanvasPos({ x, y });

      const hitKey = findTargetKeyAtPoint(e.clientX, e.clientY);
      hoverTargetRef.current = hitKey;
      setHoverTargetKey(hitKey);
    };

    const handleConnectUp = (e: MouseEvent) => {
      const finalTarget =
        hoverTargetRef.current || findTargetKeyAtPoint(e.clientX, e.clientY);
      const startPt = connectStartClientRef.current;
      const dist = startPt
        ? Math.hypot(e.clientX - startPt.x, e.clientY - startPt.y)
        : 999;

      if (finalTarget && finalTarget !== connectingFromKey) {
        addConnectionEdge(connectingFromKey, finalTarget);
        setConnectingFromKey(null);
        setPointerCanvasPos(null);
        setHoverTargetKey(null);
        hoverTargetRef.current = null;
        connectStartClientRef.current = null;
        return;
      }

      if (dist >= 6) {
        setConnectingFromKey(null);
        setPointerCanvasPos(null);
        setHoverTargetKey(null);
        hoverTargetRef.current = null;
        connectStartClientRef.current = null;
      }
    };

    window.addEventListener("mousemove", handleConnectMove);
    window.addEventListener("mouseup", handleConnectUp);
    return () => {
      window.removeEventListener("mousemove", handleConnectMove);
      window.removeEventListener("mouseup", handleConnectUp);
    };
  }, [connectingFromKey, zoomPercent, nodes, triggerPos, addConnectionEdge]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const scale = zoomPercent / 100;
      const dx = (e.clientX - dragRef.current.startClientX) / scale;
      const dy = (e.clientY - dragRef.current.startClientY) / scale;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        dragRef.current.moved = true;
      }
      const nextX = Math.max(16, Math.round(dragRef.current.origX + dx));
      const nextY = Math.max(16, Math.round(dragRef.current.origY + dy));

      if (dragRef.current.targetKey === "trigger") {
        setTriggerPos({ x: nextX, y: nextY });
      } else {
        const key = dragRef.current.targetKey;
        setNodes((prev) =>
          prev.map((n) => (n.nodeKey === key ? { ...n, posX: nextX, posY: nextY } : n))
        );
      }
    };

    const handleMouseUp = () => {
      dragRef.current = null;
      setDraggingKey(null);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [zoomPercent]);

  const startDraggingTarget = (e: React.MouseEvent, targetKey: string) => {
    if (e.button !== 0 || connectingFromKey) return;
    if (targetKey === "trigger") {
      dragRef.current = {
        targetKey: "trigger",
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: triggerPos.x,
        origY: triggerPos.y,
        moved: false,
      };
      setDraggingKey("trigger");
      return;
    }
    const found = nodes.find((n) => n.nodeKey === targetKey);
    if (!found) return;
    dragRef.current = {
      targetKey,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: found.posX ?? 435,
      origY: found.posY ?? 165,
      moved: false,
    };
    setDraggingKey(targetKey);
  };

  const filteredFlows = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    if (!q) return flows;
    return flows.filter((f) => f.name.toLowerCase().includes(q));
  }, [flows, appliedSearch]);

  const keywordList = useMemo(
    () =>
      String(keywords || "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
    [keywords]
  );

  const activeEditNode = useMemo(
    () => nodes.find((n) => n.nodeKey === editNodeDrawerKey) || null,
    [nodes, editNodeDrawerKey]
  );

  const updateNodeByKey = useCallback(
    (nodeKey: string, patch: Partial<BuilderNodeItem>) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.nodeKey !== nodeKey) return n;
          const merged = { ...n, ...patch };
          if (patch.mediaId !== undefined || patch.footerText !== undefined) {
            const curAction = parseJsonObject<Record<string, any>>(merged.actionJson, {});
            merged.actionJson = JSON.stringify({
              ...curAction,
              ...(patch.mediaId !== undefined ? { mediaId: patch.mediaId } : {}),
              ...(patch.footerText !== undefined ? { footerText: patch.footerText } : {}),
            });
          }
          return merged;
        })
      );
    },
    []
  );

  const handleAddNodeAfter = (type: NodeModuleType, parentKey: string | null) => {
    const sourceKey = parentKey || "trigger";
    const sourceIndex =
      sourceKey === "trigger"
        ? -1
        : nodes.findIndex((n) => n.nodeKey === sourceKey);
    const sourceNode = sourceIndex >= 0 ? nodes[sourceIndex] : null;
    const outgoingCount = edges.filter((e) => e.fromKey === sourceKey).length;

    const newNode = createDefaultNode(type, nodes.length, sourceKey);
    const baseX = sourceNode ? sourceNode.posX + 275 : triggerPos.x + 350;
    const baseY = sourceNode
      ? sourceNode.posY +
        (outgoingCount === 0 ? 0 : outgoingCount % 2 === 1 ? 155 : -155)
      : triggerPos.y + nodes.length * 120;

    newNode.posX = Math.max(40, baseX);
    newNode.posY = Math.max(40, baseY);

    const newEdge: FlowEdgeConnection = {
      id: `${sourceKey}__${newNode.nodeKey}`,
      fromKey: sourceKey,
      toKey: newNode.nodeKey,
    };

    const nextEdges = [...edges, newEdge];
    setEdges(nextEdges);
    setSelectedEdgeId(newEdge.id);

    setNodes((prev) => {
      const insertAt = sourceIndex >= 0 ? sourceIndex + 1 : prev.length;
      const nextList = [...prev];
      nextList.splice(insertAt, 0, newNode);
      return syncNextNodeKeysWithEdges(
        nextList.map((n, idx) => ({ ...n, sortOrder: idx })),
        nextEdges
      );
    });

    setSelectedNodeKey(newNode.nodeKey);
    setEditNodeDrawerKey(newNode.nodeKey);
    setNodeMenuAnchorKey(null);
  };

  const handleDeleteNode = (nodeKey: string, reconnectToParent: boolean) => {
    const incomingEdge = edges.find((e) => e.toKey === nodeKey);
    const outgoingEdges = edges.filter((e) => e.fromKey === nodeKey);

    let nextEdges = edges.filter(
      (e) => e.fromKey !== nodeKey && e.toKey !== nodeKey
    );

    if (reconnectToParent && incomingEdge) {
      for (const out of outgoingEdges) {
        const rewiredId = `${incomingEdge.fromKey}__${out.toKey}`;
        if (
          incomingEdge.fromKey !== out.toKey &&
          !nextEdges.some((e) => e.id === rewiredId)
        ) {
          nextEdges.push({
            id: rewiredId,
            fromKey: incomingEdge.fromKey,
            toKey: out.toKey,
          });
        }
      }
    }

    setEdges(nextEdges);
    if (selectedEdgeId && !nextEdges.some((e) => e.id === selectedEdgeId)) {
      setSelectedEdgeId(null);
    }

    setNodes((prev) => {
      const filtered = prev
        .filter((n) => n.nodeKey !== nodeKey)
        .map((n, idx) => ({ ...n, sortOrder: idx }));
      if (editNodeDrawerKey === nodeKey) setEditNodeDrawerKey(null);
      if (selectedNodeKey === nodeKey) setSelectedNodeKey(filtered[0]?.nodeKey || "");
      return syncNextNodeKeysWithEdges(filtered, nextEdges);
    });

    setDeleteNodeConfirm(null);
  };

  const persistFlowState = async (options: {
    overrideId?: string;
    overrideName?: string;
    overrideChannelNumber?: string;
    overrideWabaAccountId?: string | null;
    overridePhoneNumberId?: string | null;
    overrideKeywords?: string;
    overrideNodes?: BuilderNodeItem[];
    overrideEdges?: FlowEdgeConnection[];
    nextActive?: boolean;
    nextPublished?: boolean;
    actionLabel: string;
    openCanvasOnSuccess?: boolean;
    closeEditDrawerOnSuccess?: boolean;
    closeTriggerDrawerOnSuccess?: boolean;
  }) => {
    const targetName = (options.overrideName ?? flowName).trim();
    if (!targetName) {
      setStatusBanner({ type: "error", text: "Bot Name is required." });
      return null;
    }

    setSaving(true);
    setStatusBanner(null);

    const targetId = options.overrideId !== undefined ? options.overrideId : activeFlowId;
    const rawTargetNodes = options.overrideNodes ?? nodes;
    const targetEdges = options.overrideEdges ?? edges;
    const syncedNodes = syncNextNodeKeysWithEdges(rawTargetNodes, targetEdges);
    const existingFlowObj = targetId ? flows.find((f) => f.id === targetId) : null;
    const existingCanvas = parseJsonObject<Record<string, any>>(
      existingFlowObj?.canvasJson,
      {}
    );

    const resolvedActive =
      options.nextActive !== undefined ? options.nextActive : isActive;
    const resolvedPublished = resolvedActive
      ? options.nextPublished !== undefined
        ? options.nextPublished
        : isPublished
      : false;

    const resolvedKeywords = (options.overrideKeywords ?? keywords).trim();

    const runtimeVars = buildRuntimeVariables({
      customerPhone: testPhoneNumber || selectedChannelNumber || "",
      customerName: testCustomerName || "Customer",
      wabaId: selectedWabaId,
      phoneNumberId: selectedPhoneNumberId,
    });

    try {
      const res = await fetch("/api/automation/chatbot-flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: targetId || undefined,
          name: targetName,
          wabaAccountId:
            options.overrideWabaAccountId !== undefined
              ? options.overrideWabaAccountId
              : selectedWabaId || null,
          phoneNumberId:
            options.overridePhoneNumberId !== undefined
              ? options.overridePhoneNumberId
              : selectedPhoneNumberId || null,
          channelNumber:
            options.overrideChannelNumber !== undefined
              ? options.overrideChannelNumber
              : selectedChannelNumber || null,
          builderTier: "ADVANCE",
          triggerType,
          keywords: resolvedKeywords,
          isActive: resolvedActive,
          isPublished: resolvedPublished,
          defaultTimeoutMins,
          testPhoneNumber: testPhoneNumber.trim(),
          variablesJson: JSON.stringify(runtimeVars),
          canvasJson: JSON.stringify({
            ...existingCanvas,
            triggerPos,
            connections: targetEdges,
          }),
          nodes: syncedNodes.map((n, idx) => {
            const actionObj = parseJsonObject<Record<string, any>>(n.actionJson, {});
            if (n.mediaId) {
              actionObj.mediaId = n.mediaId;
            }
            if (n.footerText) {
              actionObj.footerText = n.footerText;
            }
            if (n.messageType === "DYNAMIC_LIST" && !actionObj.sourcePath) {
              actionObj.sourcePath = "api_response";
            }
            return {
              ...n,
              footerText: n.footerText || "",
              actionJson: JSON.stringify(actionObj),
              sortOrder: idx,
            };
          }),
        }),
      });

      const data = await res.json();
      if (res.ok && data?.success && data?.flow) {
        const saved: ChatbotFlowItem = data.flow;
        setFlows((prev) => {
          const withoutCurrent = prev.filter((f) => f.id !== saved.id);
          return [saved, ...withoutCurrent];
        });
        applyFlowToEditor(saved, Boolean(options.openCanvasOnSuccess));
        if (options.closeEditDrawerOnSuccess) {
          setEditNodeDrawerKey(null);
        }
        if (options.closeTriggerDrawerOnSuccess) {
          setTriggerDrawerOpen(false);
        }
        setStatusBanner({
          type: "success",
          text: `${options.actionLabel}: "${saved.name}"`,
        });
        return saved;
      } else {
        setStatusBanner({
          type: "error",
          text: data?.error || "Failed to save flow.",
        });
        return null;
      }
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        text: err?.message || "Network error while saving flow.",
      });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const openCreateFlowModal = () => {
    const defaultAcc = wabaAccounts[0];
    setFlowModalEditingId(null);
    setModalBotName("");
    setModalChannelNumber(defaultAcc ? getChannelDisplayValue(defaultAcc) : "");
    setModalWabaId(defaultAcc?.wabaId || "");
    setModalPhoneNumberId(defaultAcc?.phoneNumberId || "");
    setModalActive(true);
    setFlowModalOpen(true);
  };

  const openEditFlowModal = (flow: ChatbotFlowItem) => {
    setFlowModalEditingId(flow.id);
    setModalBotName(flow.name);
    setModalChannelNumber(flow.channelNumber || flow.phoneNumberId || "");
    setModalWabaId(flow.wabaAccountId || "");
    setModalPhoneNumberId(flow.phoneNumberId || "");
    setModalActive(Boolean(flow.isActive));
    setFlowModalOpen(true);
  };

  const handleSubmitFlowModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = modalBotName.trim();
    if (!cleanName) {
      setStatusBanner({ type: "error", text: "Please enter Bot Name." });
      return;
    }
    if (!modalChannelNumber.trim()) {
      setStatusBanner({ type: "error", text: "Please select Channel Number." });
      return;
    }

    const existing = flowModalEditingId
      ? flows.find((f) => f.id === flowModalEditingId)
      : null;
    const existingNodes = existing ? hydrateFlowNodes(existing.nodes || []) : [];
    const existingEdges = existing
      ? extractEdgesFromFlow(existing.canvasJson, existingNodes)
      : [];

    const saved = await persistFlowState({
      overrideId: flowModalEditingId || "",
      overrideName: cleanName,
      overrideChannelNumber: modalChannelNumber.trim(),
      overrideWabaAccountId: modalWabaId || null,
      overridePhoneNumberId: modalPhoneNumberId || null,
      overrideNodes: existingNodes,
      overrideEdges: existingEdges,
      nextActive: modalActive,
      nextPublished: modalActive ? Boolean(existing?.isPublished) : false,
      actionLabel: flowModalEditingId ? "Flow updated" : "Flow added successfully",
      openCanvasOnSuccess: !flowModalEditingId,
    });

    if (saved) {
      setFlowModalOpen(false);
    }
  };

  const handleToggleFlowCardActive = async (flow: ChatbotFlowItem) => {
    const nextActive = !flow.isActive;
    const loadedNodes = hydrateFlowNodes(flow.nodes || []);
    const loadedEdges = extractEdgesFromFlow(flow.canvasJson, loadedNodes);
    await persistFlowState({
      overrideId: flow.id,
      overrideName: flow.name,
      overrideChannelNumber: flow.channelNumber || "",
      overrideWabaAccountId: flow.wabaAccountId || null,
      overridePhoneNumberId: flow.phoneNumberId || null,
      overrideNodes: loadedNodes,
      overrideEdges: loadedEdges,
      nextActive,
      nextPublished: nextActive ? Boolean(flow.isPublished) : false,
      actionLabel: nextActive ? "Bot activated" : "Bot deactivated",
    });
  };

  const handleConfirmRelaunch = async () => {
    if (!relaunchTargetFlow) return;
    const target = relaunchTargetFlow;
    setRelaunchTargetFlow(null);
    const loadedNodes = hydrateFlowNodes(target.nodes || []);
    const loadedEdges = extractEdgesFromFlow(target.canvasJson, loadedNodes);
    await persistFlowState({
      overrideId: target.id,
      overrideName: target.name,
      overrideChannelNumber: target.channelNumber || "",
      overrideWabaAccountId: target.wabaAccountId || null,
      overridePhoneNumberId: target.phoneNumberId || null,
      overrideNodes: loadedNodes,
      overrideEdges: loadedEdges,
      nextActive: true,
      nextPublished: true,
      actionLabel: "Chat bot relaunched successfully",
    });
  };

  const handleConfirmDeleteFlow = async () => {
    if (!deleteTargetFlow) return;
    const target = deleteTargetFlow;
    setDeleteTargetFlow(null);
    setSaving(true);
    setStatusBanner(null);

    try {
      const res = await fetch(
        `/api/automation/chatbot-flows?id=${encodeURIComponent(target.id)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      const data = await res.json();
      if (res.ok && data?.success) {
        const remaining = flows.filter((f) => f.id !== target.id);
        setFlows(remaining);
        if (activeFlowId === target.id) {
          syncFlowIdToUrlAndStorage("");
          setActiveFlowId("");
          setNodes([]);
          setEdges([]);
          setScreenView("LIST");
        }
        setStatusBanner({
          type: "success",
          text: "Flow deleted successfully.",
        });
      } else {
        setStatusBanner({
          type: "error",
          text: data?.error || "Failed to delete flow.",
        });
      }
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        text: err?.message || "Network error while deleting flow.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddKeyword = () => {
    const clean = newKeywordDraft.trim();
    if (!clean) return;
    const current = keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    if (!current.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      setKeywords([...current, clean].join(", "));
    }
    setNewKeywordDraft("");
  };

  const handleRemoveKeyword = (kw: string) => {
    const next = keywords
      .split(",")
      .map((k) => k.trim())
      .filter((k) => k && k.toLowerCase() !== kw.toLowerCase());
    setKeywords(next.join(", "));
  };

  const handleMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    nodeKey: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingMedia(true);
    setStatusBanner(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (selectedWabaId) formData.append("wabaId", selectedWabaId);
      else if (selectedPhoneNumberId) formData.append("wabaId", selectedPhoneNumberId);

      const res = await fetch("/api/media/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();

      const detectedType = file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("image/")
        ? "image"
        : file.type.startsWith("audio/")
        ? "audio"
        : "document";

      if (res.ok && data?.success && data?.mediaId) {
        updateNodeByKey(nodeKey, {
          mediaId: String(data.mediaId),
          mediaUrl: String(data.mediaId),
          mediaType: detectedType,
          mediaName: data.fileName || file.name,
        });
        setStatusBanner({
          type: "success",
          text: `Uploaded to Meta (${file.name}) • Media ID: ${data.mediaId}`,
        });
      } else {
        setStatusBanner({
          type: "error",
          text: data?.error || "Media upload failed.",
        });
      }
    } catch {
      setStatusBanner({
        type: "error",
        text: "Network error during media upload.",
      });
    } finally {
      setUploadingMedia(false);
      e.target.value = "";
    }
  };

  const handleRunLiveTest = async (overrideText?: string) => {
    const cleanPhone = String(testPhoneNumber || "").replace(/\D/g, "");
    if (!cleanPhone) {
      setStatusBanner({
        type: "error",
        text: "Please enter a Test WhatsApp Number (e.g. 919876543210).",
      });
      return;
    }

    const effectiveText = overrideText !== undefined ? overrideText : testInputText;

    let extraVars: Record<string, any> = {};
    if (testCustomVarsJson.trim()) {
      try {
        const parsedVars = JSON.parse(testCustomVarsJson);
        if (parsedVars && typeof parsedVars === "object") {
          extraVars = parsedVars;
        }
      } catch {
        setStatusBanner({
          type: "error",
          text: "Invalid JSON in Test Variables.",
        });
        return;
      }
    }

    setTestingNow(true);
    setStatusBanner(null);
    try {
      let targetFlowId = activeFlowId;
      if (!targetFlowId) {
        const saved = await persistFlowState({
          nextActive: true,
          actionLabel: "Flow saved for test",
        });
        if (saved?.id) targetFlowId = saved.id;
      }

      if (!targetFlowId) {
        setStatusBanner({ type: "error", text: "Save flow before running live test." });
        return;
      }

      const resolvedName = (testCustomerName || "Customer").trim();
      const vars = {
        ...buildRuntimeVariables({
          customerPhone: cleanPhone,
          customerName: resolvedName,
          wabaId: selectedWabaId,
          phoneNumberId: selectedPhoneNumberId,
        }),
        ...extraVars,
      };

      const multiListNode = nodes.find((n) => n.messageType === "MULTI_LIST");
      const multiListOpts = parseJsonObject<Record<string, any>>(
        multiListNode?.optionsJson,
        {}
      );
      const multiListAction = parseJsonObject<Record<string, any>>(
        multiListNode?.actionJson,
        {}
      );

      const res = await fetch("/api/automation/chatbot-flows/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          flowId: targetFlowId,
          phoneNumberId: selectedPhoneNumberId || "test_phone_number_id",
          wabaId: selectedWabaId || "",
          customerPhone: cleanPhone,
          senderNumber: cleanPhone,
          customerName: resolvedName,
          profileName: resolvedName,
          variables: vars,
          text: effectiveText,
          messageText: effectiveText,
          interactivePayload: multiListNode
            ? {
                type: "list",
                buttonText: multiListOpts.buttonText || "Select Option",
                sections: multiListOpts.sections || [],
                saveAsVariable: multiListAction.saveAsVariable || "user_answer",
              }
            : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setTestResult(data.result);
        setExecutionLogs(Array.isArray(data.logs) ? data.logs : []);
        setStatusBanner({
          type: "success",
          text: `Live test executed on ${cleanPhone} (${data.result?.status || "DONE"})`,
        });
      } else {
        setStatusBanner({ type: "error", text: data?.error || "Live test failed." });
      }
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        text: err?.message || "Error running live test.",
      });
    } finally {
      setTestingNow(false);
    }
  };

  const selectedOptions = useMemo(
    () =>
      parseJsonObject<{
        buttonText?: string;
        buttons?: ButtonOption[];
        sections?: ListSectionOption[];
        cards?: CarouselCardItem[];
      }>(activeEditNode?.optionsJson, {}),
    [activeEditNode]
  );

  const selectedAction = useMemo(
    () => parseJsonObject<Record<string, any>>(activeEditNode?.actionJson, {}),
    [activeEditNode]
  );

  const updateSelectedOptions = (patch: Record<string, any>) => {
    if (!activeEditNode) return;
    updateNodeByKey(activeEditNode.nodeKey, {
      optionsJson: JSON.stringify({ ...selectedOptions, ...patch }),
    });
  };

  const updateSelectedAction = (patch: Record<string, any>) => {
    if (!activeEditNode) return;
    updateNodeByKey(activeEditNode.nodeKey, {
      actionJson: JSON.stringify({ ...selectedAction, ...patch }),
    });
  };

  const insertTokenIntoBody = (token: string) => {
    if (!activeEditNode || !token) return;
    const cur = activeEditNode.bodyText || "";
    const ta = bodyTextareaRef.current;
    if (
      ta &&
      typeof ta.selectionStart === "number" &&
      typeof ta.selectionEnd === "number"
    ) {
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const updated = `${cur.slice(0, start)}${token}${cur.slice(end)}`.slice(0, 1024);
      updateNodeByKey(activeEditNode.nodeKey, { bodyText: updated });
      return;
    }
    const nextText = (cur ? `${cur} ${token}` : token).slice(0, 1024);
    updateNodeByKey(activeEditNode.nodeKey, { bodyText: nextText });
  };

  const wrapBodySelection = (prefix: string, suffix: string) => {
    if (!activeEditNode) return;
    const cur = activeEditNode.bodyText || "";
    const ta = bodyTextareaRef.current;
    if (
      ta &&
      typeof ta.selectionStart === "number" &&
      typeof ta.selectionEnd === "number"
    ) {
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const selected = cur.slice(start, end) || "text";
      const wrapped = `${prefix}${selected}${suffix}`;
      const updated = `${cur.slice(0, start)}${wrapped}${cur.slice(end)}`.slice(0, 1024);
      updateNodeByKey(activeEditNode.nodeKey, { bodyText: updated });
      return;
    }
    const updated = `${cur}${prefix}text${suffix}`.slice(0, 1024);
    updateNodeByKey(activeEditNode.nodeKey, { bodyText: updated });
  };

  const insertTokenIntoAgentBody = (token: string) => {
    if (!activeEditNode || !token) return;
    const cur = selectedAction.emailBody || "";
    const ta = agentBodyTextareaRef.current;
    if (
      ta &&
      typeof ta.selectionStart === "number" &&
      typeof ta.selectionEnd === "number"
    ) {
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const updated = `${cur.slice(0, start)}${token}${cur.slice(end)}`.slice(0, 2000);
      updateSelectedAction({ emailBody: updated });
      return;
    }
    updateSelectedAction({ emailBody: (cur ? `${cur} ${token}` : token).slice(0, 2000) });
  };

  const wrapAgentBodySelection = (prefix: string, suffix: string) => {
    if (!activeEditNode) return;
    const cur = selectedAction.emailBody || "";
    const ta = agentBodyTextareaRef.current;
    if (
      ta &&
      typeof ta.selectionStart === "number" &&
      typeof ta.selectionEnd === "number"
    ) {
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const selected = cur.slice(start, end) || "text";
      const updated = `${cur.slice(0, start)}${prefix}${selected}${suffix}${cur.slice(
        end
      )}`.slice(0, 2000);
      updateSelectedAction({ emailBody: updated });
      return;
    }
    updateSelectedAction({ emailBody: `${cur}${prefix}text${suffix}`.slice(0, 2000) });
  };

  const getOutputAnchor = useCallback(
    (key: string) => {
      if (key === "trigger") {
        return {
          x: triggerPos.x + TRIGGER_WIDTH,
          y: triggerPos.y + TRIGGER_HEIGHT / 2 + 8,
        };
      }
      const n = nodes.find((item) => item.nodeKey === key);
      if (!n) return { x: 310, y: 292 };
      return {
        x: (n.posX ?? 435) + NODE_WIDTH,
        y: (n.posY ?? 165) + NODE_HEIGHT / 2,
      };
    },
    [nodes, triggerPos]
  );

  const getInputAnchor = useCallback(
    (key: string) => {
      if (key === "trigger") {
        return {
          x: triggerPos.x,
          y: triggerPos.y + TRIGGER_HEIGHT / 2 + 8,
        };
      }
      const n = nodes.find((item) => item.nodeKey === key);
      if (!n) return { x: 435, y: 197 };
      return {
        x: n.posX ?? 435,
        y: (n.posY ?? 165) + NODE_HEIGHT / 2,
      };
    },
    [nodes, triggerPos]
  );

  const canvasBounds = useMemo(() => {
    let maxX = Math.max(1280, triggerPos.x + TRIGGER_WIDTH + 500);
    let maxY = Math.max(660, triggerPos.y + TRIGGER_HEIGHT + 240);
    for (const n of nodes) {
      maxX = Math.max(maxX, (n.posX ?? 435) + NODE_WIDTH + 220);
      maxY = Math.max(maxY, (n.posY ?? 165) + NODE_HEIGHT + 220);
    }
    if (pointerCanvasPos) {
      maxX = Math.max(maxX, pointerCanvasPos.x + 140);
      maxY = Math.max(maxY, pointerCanvasPos.y + 120);
    }
    return { width: maxX, height: maxY };
  }, [nodes, triggerPos, pointerCanvasPos]);

  const selectedEdgeObj = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) || null,
    [edges, selectedEdgeId]
  );

  const getNodeLabelByKey = (key: string) => {
    if (key === "trigger") return "Start Trigger";
    return nodes.find((n) => n.nodeKey === key)?.title || key;
  };

  const activeMediaKind: string =
    selectedAction.mediaKind || activeEditNode?.mediaType || "none";

  const livePreviewVars = useMemo(
    () =>
      buildRuntimeVariables({
        customerPhone: testPhoneNumber || selectedChannelNumber || "919876543210",
        customerName: testCustomerName || "Customer",
        wabaId: selectedWabaId,
        phoneNumberId: selectedPhoneNumberId,
      }),
    [
      testPhoneNumber,
      selectedChannelNumber,
      testCustomerName,
      selectedWabaId,
      selectedPhoneNumberId,
    ]
  );

  const showsVariableValidator =
    activeEditNode?.messageType === "ASK_QUESTION" ||
    activeEditNode?.messageType === "LOCATION_REQUEST" ||
    activeEditNode?.messageType === "QUESTION_BUTTON" ||
    activeEditNode?.messageType === "MULTI_LIST" ||
    activeEditNode?.messageType === "DYNAMIC_LIST" ||
    activeEditNode?.messageType === "CATALOG_MESSAGE" ||
    activeEditNode?.messageType === "SEND_FLOW_MESSAGE";

  const multiListSections: ListSectionOption[] = useMemo(() => {
    if (
      Array.isArray(selectedOptions.sections) &&
      selectedOptions.sections.length > 0
    ) {
      return selectedOptions.sections;
    }
    return [
      {
        title: "Section 1",
        rows: [
          {
            id: "row_1",
            title: "Item 1",
            description: "Description 1",
            nextNodeKey: "",
          },
        ],
      },
    ];
  }, [selectedOptions.sections]);

  const totalMultiListRows = useMemo(
    () => multiListSections.reduce((sum, sec) => sum + (sec.rows?.length || 0), 0),
    [multiListSections]
  );

  const multiListQuickRows = useMemo(() => {
    const mNode = nodes.find((n) => n.messageType === "MULTI_LIST");
    if (!mNode) return [];
    const opts = parseJsonObject<{ sections?: ListSectionOption[] }>(
      mNode.optionsJson,
      {}
    );
    const secs = Array.isArray(opts.sections) ? opts.sections : [];
    const list: { id: string; title: string; nextNodeKey?: string }[] = [];
    for (const s of secs) {
      for (const r of s.rows || []) {
        if (r?.title) {
          list.push({ id: r.id, title: r.title, nextNodeKey: r.nextNodeKey });
        }
      }
    }
    return list;
  }, [nodes]);

  const dynamicSectionsCount = Math.max(
    1,
    Math.min(10, Number(selectedAction.numSections || 1))
  );
  const dynamicRowsPerSection = Math.max(
    1,
    Math.min(10, Number(selectedAction.rowsPerSection || 1))
  );
  const dynamicTotalRows = dynamicSectionsCount * dynamicRowsPerSection;

  const templateFilterMode: "WITH_VARIABLES" | "WITHOUT_VARIABLES" =
    selectedAction.templateFilterMode === "WITHOUT_VARIABLES"
      ? "WITHOUT_VARIABLES"
      : "WITH_VARIABLES";

  const filteredAccountTemplates = useMemo(() => {
    return accountTemplates.filter((tpl) => {
      const hasVars = hasTemplateVariables(tpl);
      return templateFilterMode === "WITH_VARIABLES" ? hasVars : !hasVars;
    });
  }, [accountTemplates, templateFilterMode]);

  const selectedTemplateObj = useMemo(() => {
    if (activeEditNode?.messageType !== "WHATSAPP_TEMPLATE") return null;
    const tplId = String(
      selectedAction.templateId || activeEditNode.flowId || ""
    ).trim();
    const tplName = String(selectedAction.templateName || "").trim();
    return (
      accountTemplates.find(
        (t) => (tplId && t.id === tplId) || (tplName && t.name === tplName)
      ) || null
    );
  }, [activeEditNode, selectedAction, accountTemplates]);

  const templateVariableKeys = useMemo(() => {
    const fromTemplate = selectedTemplateObj
      ? [
          ...extractPlaceholderKeys(selectedTemplateObj.headerText || ""),
          ...extractPlaceholderKeys(selectedTemplateObj.bodyText || ""),
        ]
      : [];
    const mappedKeys = Object.keys(selectedAction.variableMapping || {});
    return Array.from(new Set([...fromTemplate, ...mappedKeys]));
  }, [selectedTemplateObj, selectedAction.variableMapping]);

  const selectedFlowOptionObj = useMemo(() => {
    if (activeEditNode?.messageType !== "SEND_FLOW_MESSAGE") return null;
    const fid = String(
      selectedAction.metaFlowId || selectedAction.flowId || activeEditNode.flowId || ""
    ).trim();
    return (
      accountWhatsAppFlows.find((f) => f.metaFlowId === fid || f.id === fid) || null
    );
  }, [activeEditNode, selectedAction, accountWhatsAppFlows]);

  const questionButtons: ButtonOption[] = useMemo(() => {
    if (
      Array.isArray(selectedOptions.buttons) &&
      selectedOptions.buttons.length > 0
    ) {
      return selectedOptions.buttons.slice(0, 3);
    }
    return [
      { id: "opt_1", title: "Option 1", nextNodeKey: "" },
      { id: "opt_2", title: "Option 2", nextNodeKey: "" },
    ];
  }, [selectedOptions.buttons]);

  const carouselCards: CarouselCardItem[] = useMemo(() => {
    if (Array.isArray(selectedOptions.cards) && selectedOptions.cards.length > 0) {
      return selectedOptions.cards.slice(0, 10);
    }
    return [
      {
        id: "card_1",
        mediaUrl: "",
        bodyText: "Featured Offer 1",
        buttonId: "card_1_btn",
        buttonTitle: "Select",
        buttonUrl: "",
        nextNodeKey: "",
      },
    ];
  }, [selectedOptions.cards]);

  return (
    <div
      className="w-full max-w-none min-w-0 min-h-screen bg-[#f3f7f5] text-xs text-slate-900"
      style={headingFont}
    >
      <header className="sticky top-0 z-30 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur relative overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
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
              <span className="text-[#043629]">Chatbot Builder</span>
            </div>
            <h1 className="mt-1 text-lg sm:text-xl font-black tracking-tight text-slate-950">
              {screenView === "CANVAS"
                ? flowName || "Untitled Chatbot Flow"
                : "1. Chatbot Builder"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold font-mono text-emerald-800 tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              {screenView === "CANVAS"
                ? `${nodes.length} Steps`
                : `${flows.length} Flows`}
            </span>

            {screenView === "CANVAS" ? (
              <button
                type="button"
                onClick={() => {
                  syncFlowIdToUrlAndStorage("");
                  setScreenView("LIST");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-[#f3f7f5] px-3.5 py-2 text-xs font-extrabold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer"
              >
                ← Flows
              </button>
            ) : (
              <Link
                href="/dashboard/automation"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-[#f3f7f5] px-3.5 py-2 text-xs font-extrabold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-950"
              >
                ← Back
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="w-full max-w-none space-y-4 px-4 py-5 sm:px-6">
        {statusBanner && (
          <div
            className={`w-full rounded-xl px-4 py-2.5 font-bold border flex items-center justify-between ${
              statusBanner.type === "success"
                ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            <span>{statusBanner.text}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-xs font-black cursor-pointer ml-4"
            >
              ✕
            </button>
          </div>
        )}

        {screenView === "LIST" ? (
          <div className={`w-full ${cardBase} p-5 space-y-5 relative overflow-hidden`}>
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={{
                background:
                  "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="w-full bg-[#043629] text-white font-black text-center py-2.5 px-4 rounded-xl border border-emerald-400/20 shadow-[0_6px_16px_rgba(4,54,41,0.16)]">
                Chatbot Flows
              </div>

              <button
                type="button"
                onClick={openCreateFlowModal}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2.5 rounded-xl cursor-pointer transition inline-flex items-center gap-1.5 shadow-xs"
              >
                <span>+</span>
                <span>Add Chatbot Flow</span>
              </button>
            </div>

            <div className="w-full border border-slate-200/90 rounded-2xl p-4 space-y-3 bg-[#f3f7f5]">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-600">
                Name
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Enter Flow Name"
                  className="flex-1 min-w-[220px] border border-slate-200 rounded-xl px-3.5 py-2 bg-white text-slate-900 font-semibold focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setAppliedSearch(searchQuery)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span>▽</span>
                  <span>Filter</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setAppliedSearch("");
                  }}
                  className="border border-emerald-300 text-[#043629] hover:bg-emerald-50 font-extrabold px-4 py-2 rounded-xl cursor-pointer bg-white inline-flex items-center gap-1.5"
                >
                  <span>↺</span>
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center font-semibold text-slate-400">
                Loading chatbot flows...
              </div>
            ) : filteredFlows.length === 0 ? (
              <div className="py-14 text-center space-y-2 border border-dashed border-slate-200 rounded-2xl bg-[#f3f7f5]/60">
                <div className="text-3xl">🤖</div>
                <div className="text-sm font-black text-slate-800">
                  No Chatbot Flows Found
                </div>
                <div className="text-xs font-medium text-slate-500">
                  Click &quot;+ Add Chatbot Flow&quot; to create your first flow.
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFlows.map((flow) => (
                  <div
                    key={flow.id}
                    className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-[0_6px_22px_rgba(4,54,41,0.04)] flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:border-emerald-400 transition"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => applyFlowToEditor(flow, true)}
                          className="text-sm font-black text-[#043629] hover:text-emerald-700 hover:underline text-left truncate cursor-pointer"
                        >
                          {flow.name}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleFlowCardActive(flow)}
                          aria-label="Toggle Active"
                          className={`w-10 h-5 rounded-full transition p-0.5 cursor-pointer shrink-0 ${
                            flow.isActive ? "bg-emerald-600" : "bg-slate-300"
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white transition-transform ${
                              flow.isActive ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="space-y-1 text-[11px] text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <span>📞</span>
                          <span className="font-mono font-bold text-slate-800">
                            {flow.channelNumber || flow.phoneNumberId || "All Channels"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 font-semibold">
                          <span>🕒</span>
                          <span className="tabular-nums">
                            {flow.nodes?.length || 0} steps •{" "}
                            {flow.isPublished ? "Published" : "Draft"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openEditFlowModal(flow)}
                        title="Edit Bot Info"
                        className="w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center cursor-pointer"
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFlowToEditor(flow, true)}
                        title="Open Flow Builder"
                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-800 font-bold flex items-center justify-center cursor-pointer"
                      >
                        ⚙
                      </button>
                      <button
                        type="button"
                        onClick={() => setRelaunchTargetFlow(flow)}
                        title="Relaunch Chatbot Flow"
                        className="w-7 h-7 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold flex items-center justify-center cursor-pointer"
                      >
                        ↻
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetFlow(flow)}
                        title="Delete Flow"
                        className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold flex items-center justify-center cursor-pointer"
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div
            className={`relative w-full min-h-[680px] ${cardBase} overflow-hidden ${
              draggingKey || connectingFromKey ? "select-none" : ""
            } ${connectingFromKey ? "cursor-crosshair" : ""}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 bg-white z-20 relative">
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={{
                  background:
                    "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
                }}
              />
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    syncFlowIdToUrlAndStorage("");
                    setScreenView("LIST");
                  }}
                  className="border border-slate-200 hover:bg-[#f3f7f5] text-slate-800 font-extrabold px-2.5 py-1.5 rounded-xl cursor-pointer"
                >
                  ← Flows
                </button>

                <div className="border border-emerald-300 text-[#043629] bg-emerald-50 font-black px-3 py-1 rounded-xl">
                  {flowName || "Untitled Flow"}
                </div>

                <button
                  type="button"
                  onClick={() => setTestDrawerOpen((prev) => !prev)}
                  className="border border-slate-200 hover:bg-[#f3f7f5] text-slate-800 font-extrabold px-3 py-1.5 rounded-xl cursor-pointer"
                >
                  🧪 Live Test
                </button>

                <button
                  type="button"
                  disabled={loadingBuilderOptions}
                  onClick={() =>
                    fetchAccountBuilderOptions({
                      wabaId: selectedWabaId,
                      phoneNumberId: selectedPhoneNumberId,
                    })
                  }
                  title="Refresh account templates, published flows & catalogs"
                  className="border border-slate-200 hover:bg-[#f3f7f5] text-slate-700 font-bold px-2.5 py-1.5 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {loadingBuilderOptions ? "Syncing..." : "↻ Sync Meta Assets"}
                </button>

                {connectingFromKey && (
                  <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-300 text-emerald-900 px-2.5 py-1 rounded-xl">
                    <span className="font-semibold text-[11px]">
                      Connecting from <strong>{getNodeLabelByKey(connectingFromKey)}</strong>{" "}
                      — click or drop on target node
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setConnectingFromKey(null);
                        setPointerCanvasPos(null);
                        setHoverTargetKey(null);
                        hoverTargetRef.current = null;
                      }}
                      className="text-rose-600 hover:text-rose-700 font-bold px-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {selectedEdgeObj && (
                  <div className="inline-flex items-center gap-2 bg-emerald-50/70 border border-emerald-200 text-[#043629] px-2.5 py-1 rounded-xl">
                    <span className="font-bold text-[11px]">
                      {getNodeLabelByKey(selectedEdgeObj.fromKey)} →{" "}
                      {getNodeLabelByKey(selectedEdgeObj.toKey)}
                    </span>
                    <button
                      type="button"
                      title="Delete selected connector"
                      onClick={() => removeEdgeById(selectedEdgeObj.id)}
                      className="text-rose-600 hover:text-rose-700 font-bold px-1 cursor-pointer"
                    >
                      🗑
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <span className="hidden md:inline text-[11px] text-slate-500 font-medium">
                  Drag or click <strong className="text-emerald-700">●</strong> dot to
                  connect arrows • Click arrow to remove
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    persistFlowState({
                      nextActive: true,
                      nextPublished: true,
                      actionLabel: "Flow set live & published",
                    })
                  }
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-1.5 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Set Live"}
                </button>
              </div>
            </div>

            <div
              ref={canvasSurfaceRef}
              onClick={() => {
                setNodeMenuAnchorKey(null);
                setSelectedEdgeId(null);
                if (connectingFromKey) {
                  setConnectingFromKey(null);
                  setPointerCanvasPos(null);
                  setHoverTargetKey(null);
                  hoverTargetRef.current = null;
                }
              }}
              className="relative w-full h-[620px] overflow-auto bg-[#f3f7f5]"
              style={{
                backgroundImage: "radial-gradient(#b7c9c2 1.15px, transparent 1.15px)",
                backgroundSize: "18px 18px",
              }}
            >
              <div
                className="relative origin-top-left transition-transform"
                style={{
                  width: `${canvasBounds.width}px`,
                  height: `${canvasBounds.height}px`,
                  transform: `scale(${zoomPercent / 100})`,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setNodeMenuAnchorKey(null);
                  setSelectedEdgeId(null);
                  if (connectingFromKey) {
                    setConnectingFromKey(null);
                    setPointerCanvasPos(null);
                    setHoverTargetKey(null);
                    hoverTargetRef.current = null;
                  }
                }}
              >
                <svg
                  width={canvasBounds.width}
                  height={canvasBounds.height}
                  viewBox={`0 0 ${canvasBounds.width} ${canvasBounds.height}`}
                  className="absolute inset-0 z-10 pointer-events-none"
                >
                  <defs>
                    <marker
                      id="curve-arrow-normal"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#64748b" />
                    </marker>
                    <marker
                      id="curve-arrow-selected"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="7"
                      markerHeight="7"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#043629" />
                    </marker>
                    <marker
                      id="curve-arrow-draft"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="7"
                      markerHeight="7"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#059669" />
                    </marker>
                  </defs>

                  {edges.map((edge) => {
                    const start = getOutputAnchor(edge.fromKey);
                    const end = getInputAnchor(edge.toKey);
                    const dx = Math.max(55, Math.abs(end.x - start.x) * 0.45);
                    const pathD = `M ${start.x} ${start.y} C ${start.x + dx} ${start.y}, ${
                      end.x - dx
                    } ${end.y}, ${end.x} ${end.y}`;
                    const isSelected = selectedEdgeId === edge.id;
                    const midX = (start.x + end.x) / 2;
                    const midY = (start.y + end.y) / 2;

                    return (
                      <g key={edge.id}>
                        <path
                          d={pathD}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={18}
                          className="pointer-events-auto cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEdgeId((prev) =>
                              prev === edge.id ? null : edge.id
                            );
                          }}
                        />
                        <path
                          d={pathD}
                          fill="none"
                          stroke={isSelected ? "#043629" : "#64748b"}
                          strokeWidth={isSelected ? 2.5 : 1.8}
                          strokeDasharray="4 4"
                          markerEnd={
                            isSelected
                              ? "url(#curve-arrow-selected)"
                              : "url(#curve-arrow-normal)"
                          }
                          className="pointer-events-auto cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEdgeId((prev) =>
                              prev === edge.id ? null : edge.id
                            );
                          }}
                        />
                        {isSelected && (
                          <g
                            transform={`translate(${midX}, ${midY})`}
                            className="pointer-events-auto cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeEdgeById(edge.id);
                            }}
                          >
                            <circle
                              r={12}
                              fill="#ffffff"
                              stroke="#e11d48"
                              strokeWidth={1.8}
                            />
                            <text
                              textAnchor="middle"
                              dy="4"
                              fill="#e11d48"
                              fontSize="11"
                              fontWeight="bold"
                            >
                              🗑
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {connectingFromKey &&
                    pointerCanvasPos &&
                    (() => {
                      const start = getOutputAnchor(connectingFromKey);
                      const targetPt =
                        hoverTargetKey && hoverTargetKey !== connectingFromKey
                          ? getInputAnchor(hoverTargetKey)
                          : pointerCanvasPos;
                      const dx = Math.max(45, Math.abs(targetPt.x - start.x) * 0.45);
                      const previewD = `M ${start.x} ${start.y} C ${start.x + dx} ${
                        start.y
                      }, ${targetPt.x - dx} ${targetPt.y}, ${targetPt.x} ${targetPt.y}`;
                      return (
                        <path
                          d={previewD}
                          fill="none"
                          stroke="#059669"
                          strokeWidth={2.4}
                          strokeDasharray="4 3"
                          markerEnd="url(#curve-arrow-draft)"
                        />
                      );
                    })()}
                </svg>

                <div
                  style={{
                    left: `${triggerPos.x}px`,
                    top: `${triggerPos.y}px`,
                    width: `${TRIGGER_WIDTH}px`,
                  }}
                  onMouseDown={(e) => startDraggingTarget(e, "trigger")}
                  onMouseEnter={() => {
                    if (connectingFromKey && connectingFromKey !== "trigger") {
                      hoverTargetRef.current = "trigger";
                      setHoverTargetKey("trigger");
                    }
                  }}
                  onMouseLeave={() => {
                    if (hoverTargetKey === "trigger") {
                      hoverTargetRef.current = null;
                      setHoverTargetKey(null);
                    }
                  }}
                  onMouseUp={(e) => {
                    if (connectingFromKey && connectingFromKey !== "trigger") {
                      e.stopPropagation();
                      addConnectionEdge(connectingFromKey, "trigger");
                      setConnectingFromKey(null);
                      setPointerCanvasPos(null);
                      setHoverTargetKey(null);
                      hoverTargetRef.current = null;
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (connectingFromKey && connectingFromKey !== "trigger") {
                      addConnectionEdge(connectingFromKey, "trigger");
                      setConnectingFromKey(null);
                      setPointerCanvasPos(null);
                      setHoverTargetKey(null);
                      hoverTargetRef.current = null;
                    }
                  }}
                  className={`absolute z-20 bg-white rounded-2xl border-2 shadow-[0_6px_22px_rgba(4,54,41,0.08)] overflow-visible cursor-grab active:cursor-grabbing ${
                    hoverTargetKey === "trigger"
                      ? "border-emerald-600 ring-4 ring-emerald-400/35"
                      : draggingKey === "trigger"
                      ? "border-emerald-500 ring-4 ring-emerald-400/25"
                      : "border-[#043629]"
                  }`}
                >
                  <div className="bg-[#043629] text-white font-black px-3 py-2 rounded-t-[13px] flex items-center gap-2">
                    <span>⚡</span>
                    <span>Start Trigger</span>
                  </div>
                  <div className="p-3 space-y-2.5">
                    <div className="text-[11px] text-slate-500 font-medium">
                      Tap below to add or edit keywords.
                    </div>
                    <button
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        setEditNodeDrawerKey(null);
                        setQuickRowStepTarget(null);
                        setTriggerDrawerOpen(true);
                      }}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-1.5 px-3 rounded-xl cursor-pointer"
                    >
                      + Keyword
                    </button>
                    {keywordList.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {keywordList.map((kw) => (
                          <span
                            key={kw}
                            className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 px-2 py-0.5 rounded-md"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    className="absolute -right-9 top-[62%] -translate-y-1/2 flex items-center gap-1 z-30"
                  >
                    <button
                      type="button"
                      title="Drag or click dot to connect arrow to any module"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        connectStartClientRef.current = { x: e.clientX, y: e.clientY };
                        setConnectingFromKey("trigger");
                        setPointerCanvasPos(getOutputAnchor("trigger"));
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                      className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow cursor-grab active:cursor-grabbing ${
                        connectingFromKey === "trigger"
                          ? "bg-amber-500 scale-125"
                          : "bg-emerald-600 hover:bg-emerald-700"
                      }`}
                    />
                    <button
                      type="button"
                      title="Add connected module"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNodeMenuAnchorKey((prev) =>
                          prev === "trigger" ? null : "trigger"
                        );
                      }}
                      className="w-5 h-5 rounded-full bg-[#043629] hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shadow-xs cursor-pointer"
                    >
                      +
                    </button>

                    {nodeMenuAnchorKey === "trigger" && (
                      <div className="absolute left-7 top-0 w-60 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-1.5 space-y-0.5">
                        {MODULE_CATALOG.map((mod) => (
                          <button
                            key={mod.type}
                            type="button"
                            onClick={() => handleAddNodeAfter(mod.type, null)}
                            className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                          >
                            <span className="text-slate-600">{mod.icon}</span>
                            <span className="text-[10px] font-bold text-slate-800 truncate">
                              {mod.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {nodes.map((node, index) => {
                  const isSelected =
                    editNodeDrawerKey === node.nodeKey ||
                    selectedNodeKey === node.nodeKey;
                  const isDropTarget =
                    connectingFromKey &&
                    connectingFromKey !== node.nodeKey &&
                    hoverTargetKey === node.nodeKey;
                  const modMeta = MODULE_CATALOG.find(
                    (m) => m.type === node.messageType
                  );

                  return (
                    <div
                      key={node.nodeKey}
                      style={{
                        left: `${node.posX ?? 435 + index * 270}px`,
                        top: `${node.posY ?? 165 + (index % 2) * 185}px`,
                        width: `${NODE_WIDTH}px`,
                      }}
                      onMouseDown={(e) => startDraggingTarget(e, node.nodeKey)}
                      onMouseEnter={() => {
                        if (connectingFromKey && connectingFromKey !== node.nodeKey) {
                          hoverTargetRef.current = node.nodeKey;
                          setHoverTargetKey(node.nodeKey);
                        }
                      }}
                      onMouseLeave={() => {
                        if (hoverTargetKey === node.nodeKey) {
                          hoverTargetRef.current = null;
                          setHoverTargetKey(null);
                        }
                      }}
                      onMouseUp={(e) => {
                        if (connectingFromKey && connectingFromKey !== node.nodeKey) {
                          e.stopPropagation();
                          addConnectionEdge(connectingFromKey, node.nodeKey);
                          setConnectingFromKey(null);
                          setPointerCanvasPos(null);
                          setHoverTargetKey(null);
                          hoverTargetRef.current = null;
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (connectingFromKey && connectingFromKey !== node.nodeKey) {
                          addConnectionEdge(connectingFromKey, node.nodeKey);
                          setConnectingFromKey(null);
                          setPointerCanvasPos(null);
                          setHoverTargetKey(null);
                          hoverTargetRef.current = null;
                          return;
                        }
                        if (dragRef.current?.moved) return;
                        setSelectedNodeKey(node.nodeKey);
                        setTriggerDrawerOpen(false);
                        setQuickRowStepTarget(null);
                        setEditNodeDrawerKey(node.nodeKey);
                      }}
                      className={`absolute z-20 bg-white rounded-2xl border shadow-[0_6px_18px_rgba(4,54,41,0.05)] cursor-grab active:cursor-grabbing transition overflow-visible ${
                        isDropTarget
                          ? "border-emerald-600 ring-4 ring-emerald-400/40"
                          : isSelected
                          ? "border-emerald-600 ring-2 ring-emerald-500/25 bg-emerald-50/20"
                          : "border-slate-200/90 hover:border-emerald-300"
                      }`}
                    >
                      <div
                        title="Drop or click here to connect incoming arrow"
                        className={`absolute -left-2 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white shadow transition ${
                          isDropTarget ? "bg-emerald-600 scale-125" : "bg-slate-400"
                        }`}
                      />

                      <div className="px-3.5 py-3.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-emerald-700 text-sm">
                            {modMeta?.icon || "💬"}
                          </span>
                          <span className="font-extrabold text-slate-900 text-xs truncate">
                            {node.title || modMeta?.label || `Step ${index + 1}`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteNodeConfirm({
                              nodeKey: node.nodeKey,
                              title: node.title || `Step ${index + 1}`,
                            });
                          }}
                          title="Delete Node"
                          className="text-slate-400 hover:text-rose-600 font-bold px-1 cursor-pointer"
                        >
                          🗑
                        </button>
                      </div>

                      <div
                        onMouseDown={(e) => e.stopPropagation()}
                        className="absolute -right-9 top-1/2 -translate-y-1/2 flex items-center gap-1 z-30"
                      >
                        <button
                          type="button"
                          title="Drag or click dot to connect arrow to any module"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            connectStartClientRef.current = { x: e.clientX, y: e.clientY };
                            setConnectingFromKey(node.nodeKey);
                            setPointerCanvasPos(getOutputAnchor(node.nodeKey));
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                          }}
                          className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow cursor-grab active:cursor-grabbing ${
                            connectingFromKey === node.nodeKey
                              ? "bg-amber-500 scale-125"
                              : "bg-emerald-600 hover:bg-emerald-700"
                          }`}
                        />
                        <button
                          type="button"
                          title="Add connected module"
                          onClick={(e) => {
                            e.stopPropagation();
                            setNodeMenuAnchorKey((prev) =>
                              prev === node.nodeKey ? null : node.nodeKey
                            );
                          }}
                          className="w-5 h-5 rounded-full bg-[#043629] hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shadow-xs cursor-pointer"
                        >
                          +
                        </button>

                        {nodeMenuAnchorKey === node.nodeKey && (
                          <div className="absolute left-7 top-0 w-60 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-1.5 space-y-0.5">
                            {MODULE_CATALOG.map((mod) => (
                              <button
                                key={mod.type}
                                type="button"
                                onClick={() => handleAddNodeAfter(mod.type, node.nodeKey)}
                                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                              >
                                <span className="text-slate-600">{mod.icon}</span>
                                <span className="text-[10px] font-bold text-slate-800 truncate">
                                  {mod.label}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="absolute bottom-4 left-4 z-20 inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl shadow-sm p-1">
              <button
                type="button"
                onClick={() => setZoomPercent((z) => Math.max(70, z - 10))}
                className="w-7 h-7 rounded-lg hover:bg-[#f3f7f5] font-bold cursor-pointer"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => setZoomPercent((z) => Math.min(130, z + 10))}
                className="w-7 h-7 rounded-lg hover:bg-[#f3f7f5] font-bold cursor-pointer"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setZoomPercent(100)}
                className="px-2 h-7 rounded-lg hover:bg-[#f3f7f5] font-mono text-[11px] font-bold cursor-pointer tabular-nums"
              >
                {zoomPercent}%
              </button>
              {selectedEdgeObj && (
                <button
                  type="button"
                  title="Delete selected arrow"
                  onClick={() => removeEdgeById(selectedEdgeObj.id)}
                  className="w-7 h-7 rounded-lg hover:bg-rose-50 text-rose-600 font-bold cursor-pointer"
                >
                  🗑
                </button>
              )}
            </div>

            {triggerDrawerOpen && (
              <div className="fixed inset-y-0 right-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col justify-between">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between relative">
                  <div
                    className="absolute inset-x-0 top-0 h-1"
                    style={{
                      background:
                        "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
                    }}
                  />
                  <h3 className="text-sm font-black text-slate-950 pt-0.5">
                    Whatsapp Event Keyword
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTriggerDrawerOpen(false)}
                    className="text-slate-400 hover:text-slate-700 font-bold px-2 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-4 space-y-4 overflow-y-auto flex-1">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600">
                      Trigger Match Mode
                    </label>
                    <select
                      value={triggerType}
                      onChange={(e) => setTriggerType(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-bold text-slate-900"
                    >
                      <option value="CONTAINS">Message contains</option>
                      <option value="KEYWORD">Exact keyword match</option>
                      <option value="FIRST_MESSAGE">First user message</option>
                      <option value="ANY_MESSAGE">Any message</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600">
                      Keywords
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newKeywordDraft}
                        onChange={(e) => setNewKeywordDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddKeyword();
                          }
                        }}
                        placeholder="Type keyword (e.g. hi, price)"
                        className="flex-1 border border-slate-200 rounded-xl px-3 py-2 bg-white font-semibold"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddKeyword}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-1.5 rounded-xl cursor-pointer"
                      >
                        + Add Keyword
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          const cleanDraft = newKeywordDraft.trim();
                          const current = keywords
                            .split(",")
                            .map((k) => k.trim())
                            .filter(Boolean);
                          const mergedKeywords =
                            cleanDraft &&
                            !current.some(
                              (k) => k.toLowerCase() === cleanDraft.toLowerCase()
                            )
                              ? [...current, cleanDraft].join(", ")
                              : current.join(", ");
                          setKeywords(mergedKeywords);
                          setNewKeywordDraft("");
                          persistFlowState({
                            overrideKeywords: mergedKeywords,
                            actionLabel: "Trigger Keyword saved to database",
                            closeTriggerDrawerOnSuccess: true,
                          });
                        }}
                        className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-1.5 rounded-xl cursor-pointer disabled:opacity-50"
                      >
                        {saving ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                      Active Keywords ({keywordList.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {keywordList.length === 0 ? (
                        <span className="text-[11px] text-slate-400">
                          No keywords added yet.
                        </span>
                      ) : (
                        keywordList.map((kw) => (
                          <span
                            key={kw}
                            className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-1 rounded-lg font-bold"
                          >
                            <span>{kw}</span>
                            <button
                              type="button"
                              title="Delete keyword"
                              onClick={() => handleRemoveKeyword(kw)}
                              className="text-emerald-700 hover:text-rose-600 font-bold cursor-pointer"
                            >
                              ×
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeEditNode && (
              <div className="fixed inset-y-0 right-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col justify-between">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between relative">
                  <div
                    className="absolute inset-x-0 top-0 h-1"
                    style={{
                      background:
                        "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
                    }}
                  />
                  <h3 className="text-sm font-black text-slate-950 pt-0.5">
                    {activeEditNode.messageType === "GOOGLE_SHEET_REPORT"
                      ? "Export To Google Sheet"
                      : activeEditNode.messageType === "GOOGLE_CALENDAR_BOOKING"
                      ? "Export To Google Calendar"
                      : activeEditNode.messageType === "AGENT_NOTIFICATION"
                      ? "Send Agent Notification"
                      : activeEditNode.messageType === "SEND_FLOW_MESSAGE"
                      ? "Send Flow Message"
                      : activeEditNode.messageType === "DYNAMIC_LIST"
                      ? "Dynamic Multi-List"
                      : activeEditNode.messageType === "MULTI_LIST"
                      ? "Multi List"
                      : activeEditNode.messageType === "DELAY"
                      ? "Delay"
                      : activeEditNode.messageType === "WHATSAPP_TEMPLATE"
                      ? "Send Whatsapp Template Message"
                      : `Edit Node • ${activeEditNode.messageType}`}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickRowStepTarget(null);
                      setEditNodeDrawerKey(null);
                    }}
                    className="text-slate-400 hover:text-slate-700 font-bold px-2 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
                  {activeEditNode.messageType === "WHATSAPP_TEMPLATE" ? (
                    <div className="space-y-3">
                      <div className="border border-slate-200 rounded-2xl p-4 bg-[#f3f7f5]/60 text-center space-y-2.5">
                        <div className="text-[#043629] font-black text-sm flex items-center justify-center gap-1.5">
                          <span>💬</span>
                          <span>Configure WhatsApp Template Message</span>
                        </div>
                        <Link
                          href="/dashboard/templates"
                          target="_blank"
                          className="inline-flex items-center justify-center gap-1.5 border border-slate-200 hover:bg-emerald-50 text-slate-800 font-bold px-4 py-1.5 rounded-xl bg-white text-[11px]"
                        >
                          <span>⚙</span>
                          <span>Manage WhatsApp Template</span>
                        </Link>
                      </div>

                      <div className="space-y-1.5 bg-[#f3f7f5] border border-slate-200 rounded-xl p-2.5">
                        <div className="text-[11px] font-bold text-slate-800">
                          Chatbot Template Type:
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedAction({
                                templateFilterMode: "WITH_VARIABLES",
                              })
                            }
                            className={`py-1.5 px-2.5 rounded-xl font-extrabold border text-[11px] cursor-pointer transition ${
                              templateFilterMode === "WITH_VARIABLES"
                                ? "bg-[#043629] text-white border-[#043629]"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            Variable Templates
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedAction({
                                templateFilterMode: "WITHOUT_VARIABLES",
                              })
                            }
                            className={`py-1.5 px-2.5 rounded-xl font-extrabold border text-[11px] cursor-pointer transition ${
                              templateFilterMode === "WITHOUT_VARIABLES"
                                ? "bg-[#043629] text-white border-[#043629]"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            No Variable Templates
                          </button>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {templateFilterMode === "WITH_VARIABLES"
                            ? "Showing templates that contain {{variables}}."
                            : "Showing templates without any {{variables}}."}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="block font-bold text-slate-700">
                            Approved Template <span className="text-rose-500">*</span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              fetchAccountBuilderOptions({
                                wabaId: selectedWabaId,
                                phoneNumberId: selectedPhoneNumberId,
                              })
                            }
                            className="text-[10px] font-bold text-emerald-700 underline cursor-pointer"
                          >
                            Refresh Templates
                          </button>
                        </div>
                        <select
                          value={
                            selectedAction.templateId ||
                            selectedTemplateObj?.id ||
                            activeEditNode.flowId ||
                            ""
                          }
                          onChange={(e) => {
                            const pickedId = e.target.value;
                            const tpl = accountTemplates.find((t) => t.id === pickedId);
                            updateSelectedAction({
                              templateId: pickedId,
                              templateName: tpl?.name || "",
                              language: tpl?.language || "en_US",
                            });
                            updateNodeByKey(activeEditNode.nodeKey, {
                              flowId: pickedId,
                              title: tpl?.name || "WHATSAPP TEMPLATE",
                              headerText: tpl?.headerText || "",
                              bodyText: tpl?.bodyText || "",
                              footerText: tpl?.footerText || "",
                            });
                          }}
                          className="w-full border border-emerald-400 rounded-xl px-3 py-2 bg-white font-bold"
                        >
                          <option value="">
                            {loadingBuilderOptions
                              ? "Loading approved templates..."
                              : filteredAccountTemplates.length === 0
                              ? templateFilterMode === "WITH_VARIABLES"
                                ? "-- No Variable Templates Found --"
                                : "-- No Non-Variable Templates Found --"
                              : "-- Select Approved Template --"}
                          </option>
                          {filteredAccountTemplates.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.name} ({tpl.language}) • {tpl.category || "MARKETING"}
                            </option>
                          ))}
                          {selectedTemplateObj &&
                            !filteredAccountTemplates.some(
                              (t) => t.id === selectedTemplateObj.id
                            ) && (
                              <option value={selectedTemplateObj.id}>
                                {selectedTemplateObj.name} ({selectedTemplateObj.language})
                                • Selected
                              </option>
                            )}
                        </select>
                      </div>

                      {selectedTemplateObj && (
                        <>
                          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between">
                              <span className="font-black text-emerald-950">
                                {selectedTemplateObj.name}
                              </span>
                              <span className="bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                                {selectedTemplateObj.status}
                              </span>
                            </div>
                            {selectedTemplateObj.headerText && (
                              <div className="font-bold text-slate-800">
                                {selectedTemplateObj.headerText}
                              </div>
                            )}
                            <div className="whitespace-pre-wrap text-slate-700 leading-relaxed">
                              {selectedTemplateObj.bodyText}
                            </div>
                            {selectedTemplateObj.footerText && (
                              <div className="text-[10px] text-slate-500 pt-1 border-t border-emerald-200/70">
                                {selectedTemplateObj.footerText}
                              </div>
                            )}
                          </div>

                          {["IMAGE", "VIDEO", "DOCUMENT"].includes(
                            String(selectedTemplateObj.headerType || "").toUpperCase()
                          ) && (
                            <div className="space-y-1">
                              <label className="block font-bold text-slate-700">
                                Header Media URL / Media ID (
                                {selectedTemplateObj.headerType})
                              </label>
                              <input
                                type="text"
                                value={
                                  selectedAction.headerMediaUrl ||
                                  activeEditNode.mediaUrl ||
                                  ""
                                }
                                onChange={(e) => {
                                  updateSelectedAction({
                                    headerMediaUrl: e.target.value,
                                  });
                                  updateNodeByKey(activeEditNode.nodeKey, {
                                    mediaUrl: e.target.value,
                                    mediaId: e.target.value,
                                  });
                                }}
                                placeholder="Enter HTTPS media URL or Meta Media ID"
                                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white font-mono text-[11px]"
                              />
                            </div>
                          )}

                          <div className="space-y-2 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                            <div className="font-black text-slate-800 text-[11px]">
                              Template Variables Mapping ({templateVariableKeys.length})
                            </div>

                            {templateVariableKeys.map((vKey) => {
                              const currentMapping =
                                (selectedAction.variableMapping &&
                                  selectedAction.variableMapping[vKey]) ||
                                "";
                              return (
                                <div
                                  key={vKey}
                                  className="grid grid-cols-12 gap-1.5 items-center"
                                >
                                  <span className="col-span-4 font-mono text-[10px] font-bold text-slate-700 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-center truncate">
                                    {`{{${vKey}}}`}
                                  </span>
                                  <input
                                    type="text"
                                    value={currentMapping}
                                    onChange={(e) => {
                                      const prevMap =
                                        selectedAction.variableMapping || {};
                                      updateSelectedAction({
                                        variableMapping: {
                                          ...prevMap,
                                          [vKey]: e.target.value,
                                        },
                                      });
                                    }}
                                    placeholder="{{name}} or value"
                                    className="col-span-6 border border-slate-200 rounded-lg px-2 py-1.5 bg-white font-mono text-[11px]"
                                  />
                                  <button
                                    type="button"
                                    title="Delete variable mapping"
                                    onClick={() => {
                                      const prevMap = {
                                        ...(selectedAction.variableMapping || {}),
                                      };
                                      delete prevMap[vKey];
                                      updateSelectedAction({
                                        variableMapping: prevMap,
                                      });
                                    }}
                                    className="col-span-2 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold flex items-center justify-center cursor-pointer"
                                  >
                                    🗑
                                  </button>
                                </div>
                              );
                            })}

                            <div className="grid grid-cols-12 gap-1.5 items-center pt-1 border-t border-slate-200">
                              <input
                                type="text"
                                value={newCustomVarKey}
                                onChange={(e) =>
                                  setNewCustomVarKey(
                                    e.target.value.replace(/[^a-zA-Z0-9_]/g, "")
                                  )
                                }
                                placeholder="var_name"
                                className="col-span-4 border border-slate-200 rounded-lg px-2 py-1.5 bg-white font-mono text-[11px]"
                              />
                              <input
                                type="text"
                                value={newCustomVarVal}
                                onChange={(e) => setNewCustomVarVal(e.target.value)}
                                placeholder="{{token}} or static"
                                className="col-span-5 border border-slate-200 rounded-lg px-2 py-1.5 bg-white font-mono text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const cleanVar = newCustomVarKey.trim();
                                  if (!cleanVar) return;
                                  const prevMap = {
                                    ...(selectedAction.variableMapping || {}),
                                  };
                                  prevMap[cleanVar] = newCustomVarVal.trim();
                                  updateSelectedAction({ variableMapping: prevMap });
                                  setNewCustomVarKey("");
                                  setNewCustomVarVal("");
                                }}
                                className="col-span-3 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                              >
                                + Add
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  ) : activeEditNode.messageType === "DELAY" ? (
                    <div className="space-y-3">
                      <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-[11px] text-emerald-950 leading-relaxed">
                        This node pauses the chatbot flow for a specified number of seconds
                        before proceeding.
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Node Title (optional)
                        </label>
                        <input
                          type="text"
                          value={activeEditNode.title}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              title: e.target.value,
                            })
                          }
                          placeholder="e.g., Wait 5 seconds"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Delay Duration <span className="text-rose-500">*</span>
                        </label>
                        <div className="flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden">
                          <input
                            type="number"
                            min={1}
                            max={3600}
                            value={selectedAction.seconds ?? selectedAction.delayValue ?? 5}
                            onChange={(e) => {
                              const val = Math.max(1, Number(e.target.value) || 1);
                              updateSelectedAction({
                                seconds: val,
                                delayValue: val,
                                delayUnit: "SECONDS",
                              });
                            }}
                            className="flex-1 px-3 py-2 bg-white font-mono text-slate-900 focus:outline-none tabular-nums"
                          />
                          <span className="px-3 py-2 bg-[#f3f7f5] border-l border-slate-200 font-bold text-slate-600">
                            Seconds
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : activeEditNode.messageType === "GOOGLE_SHEET_REPORT" ? (
                    <div className="space-y-3 bg-[#f3f7f5] p-3.5 rounded-xl border border-slate-200">
                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 text-[11px] text-emerald-950 leading-relaxed">
                        Direct sheet/webhook export configuration—no extra OAuth account
                        setup required.
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Node Title
                        </label>
                        <input
                          type="text"
                          value={activeEditNode.title}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Google Sheet"
                          className="w-full border border-slate-200 rounded-xl p-2 bg-white text-[11px]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Spreadsheet ID / URL
                        </label>
                        <input
                          type="text"
                          value={selectedAction.spreadsheetId || ""}
                          onChange={(e) =>
                            updateSelectedAction({ spreadsheetId: e.target.value })
                          }
                          placeholder="Enter Google Sheet ID or URL"
                          className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-[11px]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Sheet / Tab Name
                          </label>
                          <input
                            type="text"
                            value={selectedAction.sheetName || "Sheet1"}
                            onChange={(e) =>
                              updateSelectedAction({ sheetName: e.target.value })
                            }
                            placeholder="Sheet1"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white text-[11px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Columns (comma separated)
                          </label>
                          <input
                            type="text"
                            value={
                              selectedAction.columnsCsv ||
                              "name, phone, email, requirement"
                            }
                            onChange={(e) =>
                              updateSelectedAction({ columnsCsv: e.target.value })
                            }
                            placeholder="name, phone, service"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-[11px]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Apps Script / Webhook URL
                        </label>
                        <input
                          type="text"
                          value={selectedAction.webhookUrl || ""}
                          onChange={(e) =>
                            updateSelectedAction({ webhookUrl: e.target.value })
                          }
                          placeholder="https://script.google.com/macros/s/..."
                          className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-[11px]"
                        />
                      </div>
                    </div>
                  ) : activeEditNode.messageType === "GOOGLE_CALENDAR_BOOKING" ? (
                    <div className="space-y-3 bg-[#f3f7f5] p-3.5 rounded-xl border border-slate-200">
                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 text-[11px] text-emerald-950 leading-relaxed">
                        Direct event / appointment booking setup using flow variables and
                        webhook endpoint.
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => updateSelectedAction({ bookingMode: "EVENT" })}
                          className={`py-2 px-3 rounded-xl font-extrabold border text-[11px] cursor-pointer transition ${
                            (selectedAction.bookingMode || "EVENT") === "EVENT"
                              ? "bg-[#043629] text-white border-[#043629]"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          📅 Event
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedAction({
                              bookingMode: "APPOINTMENT_SCHEDULE",
                            })
                          }
                          className={`py-2 px-3 rounded-xl font-extrabold border text-[11px] cursor-pointer transition ${
                            selectedAction.bookingMode === "APPOINTMENT_SCHEDULE"
                              ? "bg-[#043629] text-white border-[#043629]"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          🕒 Appointment Schedule
                        </button>
                      </div>

                      <div className="space-y-2 pt-1">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Node Title
                          </label>
                          <input
                            type="text"
                            value={activeEditNode.title}
                            onChange={(e) =>
                              updateNodeByKey(activeEditNode.nodeKey, {
                                title: e.target.value,
                              })
                            }
                            placeholder="Google Calendar"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white text-[11px]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            {selectedAction.bookingMode === "APPOINTMENT_SCHEDULE"
                              ? "Appointment Title"
                              : "Event Title"}
                          </label>
                          <input
                            type="text"
                            value={selectedAction.eventTitle || ""}
                            onChange={(e) =>
                              updateSelectedAction({ eventTitle: e.target.value })
                            }
                            placeholder="e.g. Demo Call with {{customer_name}}"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white text-[11px]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label className="block text-[11px] font-bold text-slate-700">
                              Date Variable / Value
                            </label>
                            <input
                              type="text"
                              value={selectedAction.dateValue || "{{current_date}}"}
                              onChange={(e) =>
                                updateSelectedAction({ dateValue: e.target.value })
                              }
                              placeholder="{{current_date}}"
                              className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-[11px]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[11px] font-bold text-slate-700">
                              Time / Slot Variable
                            </label>
                            <input
                              type="text"
                              value={selectedAction.timeValue || "{{booking_time}}"}
                              onChange={(e) =>
                                updateSelectedAction({ timeValue: e.target.value })
                              }
                              placeholder="{{booking_time}}"
                              className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-[11px]"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Attendee Email / Phone Variable
                          </label>
                          <input
                            type="text"
                            value={selectedAction.attendeeValue || "{{customer_phone}}"}
                            onChange={(e) =>
                              updateSelectedAction({ attendeeValue: e.target.value })
                            }
                            placeholder="{{customer_phone}} or {{customer_email}}"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-[11px]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Booking Webhook URL
                          </label>
                          <input
                            type="text"
                            value={selectedAction.webhookUrl || ""}
                            onChange={(e) =>
                              updateSelectedAction({ webhookUrl: e.target.value })
                            }
                            placeholder="https://api.example.com/calendar/book"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-[11px]"
                          />
                        </div>
                      </div>
                    </div>
                  ) : activeEditNode.messageType === "AGENT_NOTIFICATION" ? (
                    <div className="space-y-3">
                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 text-[11px] text-emerald-950 leading-relaxed flex items-start gap-2">
                        <span className="text-emerald-700 font-bold mt-0.5">ⓘ</span>
                        <span>
                          This node allows the chatbot to <strong>send notifications</strong>{" "}
                          to agents via different channels like WhatsApp and Email.
                        </span>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Provider Type:
                        </label>
                        <select
                          value={selectedAction.providerType || "EMAIL"}
                          onChange={(e) =>
                            updateSelectedAction({ providerType: e.target.value })
                          }
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-bold"
                        >
                          <option value="EMAIL">Select Email Provider / Email</option>
                          <option value="SMTP">SMTP Mailer</option>
                          <option value="WHATSAPP">WhatsApp Agent Alert</option>
                          <option value="BOTH">Email + WhatsApp</option>
                        </select>
                      </div>

                      {(selectedAction.providerType === "WHATSAPP" ||
                        selectedAction.providerType === "BOTH") && (
                        <div className="space-y-1">
                          <label className="block font-bold text-slate-700">
                            Agent WhatsApp Number:
                          </label>
                          <input
                            type="text"
                            value={selectedAction.agentPhone || ""}
                            onChange={(e) =>
                              updateSelectedAction({ agentPhone: e.target.value })
                            }
                            placeholder="e.g. 919876543210"
                            className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white font-mono"
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="block font-bold text-slate-700">
                            From Email ID:
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedAction({
                                customFromEmailMode: !selectedAction.customFromEmailMode,
                              })
                            }
                            className="text-[10px] font-bold text-emerald-700 underline cursor-pointer"
                          >
                            {selectedAction.customFromEmailMode
                              ? "Select Account Email"
                              : "Enter Custom Email"}
                          </button>
                        </div>

                        {selectedAction.customFromEmailMode ||
                        accountSenderEmails.length === 0 ? (
                          <input
                            type="email"
                            value={selectedAction.fromEmail || ""}
                            onChange={(e) =>
                              updateSelectedAction({ fromEmail: e.target.value })
                            }
                            placeholder="Enter sender email (configured in SMTP/Account)"
                            className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                          />
                        ) : (
                          <select
                            value={selectedAction.fromEmail || ""}
                            onChange={(e) =>
                              updateSelectedAction({ fromEmail: e.target.value })
                            }
                            className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                          >
                            <option value="">-- Select Account Email --</option>
                            {accountSenderEmails.map((em) => (
                              <option key={em} value={em}>
                                {em}
                              </option>
                            ))}
                            {selectedAction.fromEmail &&
                              !accountSenderEmails.includes(selectedAction.fromEmail) && (
                                <option value={selectedAction.fromEmail}>
                                  {selectedAction.fromEmail}
                                </option>
                              )}
                          </select>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Recipient Email:
                        </label>
                        <input
                          type="text"
                          value={selectedAction.recipientEmail || ""}
                          onChange={(e) =>
                            updateSelectedAction({ recipientEmail: e.target.value })
                          }
                          placeholder="e.g. agent@yourcompany.com"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                        <div className="text-[10px] text-slate-400">
                          Comma separated for multiple recipients.
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          CC Email:
                        </label>
                        <input
                          type="text"
                          value={selectedAction.ccEmail || ""}
                          onChange={(e) =>
                            updateSelectedAction({ ccEmail: e.target.value })
                          }
                          placeholder="e.g. manager@yourcompany.com"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                        <div className="text-[10px] text-slate-400">
                          Comma separated for multiple CC emails.
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Email Subject:
                        </label>
                        <input
                          type="text"
                          value={selectedAction.emailSubject || ""}
                          onChange={(e) =>
                            updateSelectedAction({ emailSubject: e.target.value })
                          }
                          placeholder="Enter email subject"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block font-bold text-slate-700">
                            Email Body:
                          </label>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                insertTokenIntoAgentBody(e.target.value);
                                e.target.value = "";
                              }
                            }}
                            className="border border-slate-200 text-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold bg-white cursor-pointer"
                          >
                            <option value="">Select Variable</option>
                            {SYSTEM_VARIABLES.map((v) => (
                              <option key={v.token} value={v.token}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center gap-2 border border-slate-200 rounded-t-xl px-2.5 py-1.5 bg-[#f3f7f5] font-bold text-slate-700">
                          <button
                            type="button"
                            onClick={() => wrapAgentBodySelection("*", "*")}
                            className="hover:text-emerald-700 px-1 cursor-pointer"
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapAgentBodySelection("_", "_")}
                            className="italic hover:text-emerald-700 px-1 cursor-pointer"
                          >
                            I
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapAgentBodySelection("~", "~")}
                            className="line-through hover:text-emerald-700 px-1 cursor-pointer"
                          >
                            S
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapAgentBodySelection("```", "```")}
                            className="font-mono hover:text-emerald-700 px-1 cursor-pointer"
                          >
                            &lt;/&gt;
                          </button>
                          <button
                            type="button"
                            onClick={() => insertTokenIntoAgentBody("🔔")}
                            className="hover:text-emerald-700 px-1 cursor-pointer"
                          >
                            ☺
                          </button>
                        </div>

                        <textarea
                          ref={agentBodyTextareaRef}
                          rows={5}
                          value={selectedAction.emailBody || ""}
                          onChange={(e) =>
                            updateSelectedAction({ emailBody: e.target.value })
                          }
                          placeholder="Enter email content"
                          className="w-full border border-t-0 border-slate-200 rounded-b-xl p-2.5 bg-white"
                        />
                      </div>
                    </div>
                  ) : activeEditNode.messageType === "SEND_FLOW_MESSAGE" ? (
                    <div className="space-y-3">
                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 text-[11px] text-emerald-950 leading-relaxed flex items-start gap-2">
                        <span className="text-emerald-700 font-bold mt-0.5">ⓘ</span>
                        <span>
                          This node sends a published Meta WhatsApp Flow form from your
                          selected WABA account and captures user responses.
                        </span>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Flow Header Text
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={activeEditNode.headerText || ""}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              headerText: e.target.value.slice(0, 60),
                            })
                          }
                          placeholder="Enter flow header text"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                        <div className="text-right text-[10px] text-slate-400 font-mono tabular-nums">
                          {(activeEditNode.headerText || "").length}/60
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block font-bold text-slate-700">
                            Flow Body Text
                          </label>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                insertTokenIntoBody(e.target.value);
                                e.target.value = "";
                              }
                            }}
                            className="border border-slate-200 text-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold bg-white cursor-pointer"
                          >
                            <option value="">Select Variable</option>
                            {SYSTEM_VARIABLES.map((v) => (
                              <option key={v.token} value={v.token}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          ref={bodyTextareaRef}
                          rows={3}
                          maxLength={1024}
                          value={activeEditNode.bodyText}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              bodyText: e.target.value.slice(0, 1024),
                            })
                          }
                          placeholder="Enter flow body text"
                          className="w-full border border-slate-200 rounded-xl p-2.5 bg-white"
                        />
                        <div className="text-right text-[10px] text-slate-400 font-mono tabular-nums">
                          {(activeEditNode.bodyText || "").length}/1024
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Flow Footer Text
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={activeEditNode.footerText || ""}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              footerText: e.target.value.slice(0, 60),
                            })
                          }
                          placeholder="Enter flow footer text"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                        <div className="text-right text-[10px] text-slate-400 font-mono tabular-nums">
                          {(activeEditNode.footerText || "").length}/60
                        </div>
                      </div>

                      <div className="space-y-2 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="block text-[11px] font-bold text-slate-700">
                              Select Published Flow (Account WABA)
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                fetchAccountBuilderOptions({
                                  wabaId: selectedWabaId,
                                  phoneNumberId: selectedPhoneNumberId,
                                })
                              }
                              className="text-[10px] font-bold text-emerald-700 underline cursor-pointer"
                            >
                              Refresh
                            </button>
                          </div>
                          <select
                            value={
                              selectedAction.metaFlowId ||
                              selectedAction.flowId ||
                              activeEditNode.flowId ||
                              ""
                            }
                            onChange={(e) => {
                              const nextFlowVal = e.target.value;
                              const matched = accountWhatsAppFlows.find(
                                (f) => f.metaFlowId === nextFlowVal || f.id === nextFlowVal
                              );
                              const firstScreen =
                                (matched?.screens && matched.screens[0]) ||
                                "FIRST_SCREEN";
                              updateSelectedAction({
                                flowId: matched?.id || nextFlowVal,
                                metaFlowId: matched?.metaFlowId || nextFlowVal,
                                screenId: firstScreen,
                              });
                              updateNodeByKey(activeEditNode.nodeKey, {
                                flowId: matched?.metaFlowId || nextFlowVal,
                              });
                            }}
                            className="w-full border border-emerald-400 rounded-xl p-2 bg-white font-bold"
                          >
                            <option value="">
                              {loadingBuilderOptions
                                ? "Loading published flows..."
                                : accountWhatsAppFlows.length === 0
                                ? "-- No Published WhatsApp Flows Found --"
                                : "-- Select Published Flow --"}
                            </option>
                            {accountWhatsAppFlows.map((f) => {
                              const val = f.metaFlowId || f.id;
                              return (
                                <option key={f.id} value={val}>
                                  {f.name} ({f.status})
                                  {f.metaFlowId ? ` • ID: ${f.metaFlowId}` : ""}
                                </option>
                              );
                            })}
                            {(selectedAction.metaFlowId ||
                              selectedAction.flowId ||
                              activeEditNode.flowId) &&
                              !selectedFlowOptionObj && (
                                <option
                                  value={
                                    selectedAction.metaFlowId ||
                                    selectedAction.flowId ||
                                    activeEditNode.flowId
                                  }
                                >
                                  {selectedAction.metaFlowId ||
                                    selectedAction.flowId ||
                                    activeEditNode.flowId}
                                </option>
                              )}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            First Screen Name
                          </label>
                          <input
                            type="text"
                            value={selectedAction.screenId || "FIRST_SCREEN"}
                            onChange={(e) =>
                              updateSelectedAction({ screenId: e.target.value })
                            }
                            placeholder="e.g. FIRST_SCREEN"
                            className="w-full border border-emerald-500 rounded-xl p-2 bg-white font-mono font-bold"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Button Text
                          </label>
                          <input
                            type="text"
                            maxLength={20}
                            value={selectedAction.ctaText || ""}
                            onChange={(e) =>
                              updateSelectedAction({
                                ctaText: e.target.value.slice(0, 20),
                              })
                            }
                            placeholder="Enter button text"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white"
                          />
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span>Please Enter Button Text.</span>
                            <span className="font-mono tabular-nums">
                              {(selectedAction.ctaText || "").length}/20
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : activeEditNode.messageType === "DYNAMIC_LIST" ? (
                    <div className="space-y-3">
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-[10px] text-amber-900 space-y-0.5">
                        <div className="font-bold">
                          ⚠ WhatsApp Limits: Max 10 sections | Max 10 rows total
                        </div>
                        <div>
                          Section title: 24 chars | Row title: 24 chars | Description: 72
                          chars
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Bot Title
                        </label>
                        <input
                          type="text"
                          maxLength={120}
                          value={activeEditNode.title}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Enter bot title"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Header</label>
                        <input
                          type="text"
                          maxLength={60}
                          value={activeEditNode.headerText || ""}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              headerText: e.target.value.slice(0, 60),
                            })
                          }
                          placeholder="Enter header"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block font-bold text-slate-700">
                            Body <span className="text-rose-500">*</span>
                          </label>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                insertTokenIntoBody(e.target.value);
                                e.target.value = "";
                              }
                            }}
                            className="border border-slate-200 text-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold bg-white cursor-pointer"
                          >
                            <option value="">Select Variable</option>
                            {SYSTEM_VARIABLES.map((v) => (
                              <option key={v.token} value={v.token}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          ref={bodyTextareaRef}
                          rows={3}
                          maxLength={1024}
                          value={activeEditNode.bodyText}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              bodyText: e.target.value.slice(0, 1024),
                            })
                          }
                          placeholder="Enter the main message for this message type"
                          className="w-full border border-slate-200 rounded-xl p-2.5 bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Footer{" "}
                          <span className="text-slate-400 font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={activeEditNode.footerText || ""}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              footerText: e.target.value.slice(0, 60),
                            })
                          }
                          placeholder="Enter footer text"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Menu Label Text <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          maxLength={20}
                          value={
                            selectedAction.buttonText || selectedOptions.buttonText || ""
                          }
                          onChange={(e) => {
                            const val = e.target.value.slice(0, 20);
                            updateSelectedAction({ buttonText: val });
                            updateSelectedOptions({ buttonText: val });
                          }}
                          placeholder="e.g. View Options"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                      </div>

                      <div className="space-y-2.5 bg-[#f3f7f5] border border-emerald-200 rounded-xl p-3">
                        <div className="font-black text-slate-900 text-[11px]">
                          ⚡ Dynamic List Configuration
                        </div>

                        <label className="flex items-start gap-2 text-[11px] text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedAction.enablePagination)}
                            onChange={(e) =>
                              updateSelectedAction({ enablePagination: e.target.checked })
                            }
                            className="mt-0.5 accent-emerald-600"
                          />
                          <span>
                            <strong>Enable Pagination / more than 10 records</strong>
                            <span className="block text-[10px] text-slate-500">
                              Unchecked: row-wise output ports for up to 10 records.
                            </span>
                          </span>
                        </label>

                        <div className="flex items-center justify-between gap-2">
                          <div className="space-y-1 flex-1">
                            <label className="block text-[10px] font-bold text-slate-600">
                              Number of Sections [1-10]
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={dynamicSectionsCount}
                              onChange={(e) =>
                                updateSelectedAction({
                                  numSections: Math.max(
                                    1,
                                    Math.min(10, Number(e.target.value) || 1)
                                  ),
                                })
                              }
                              className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white font-mono tabular-nums"
                            />
                          </div>
                          <div className="bg-[#043629] text-white font-bold px-3 py-1.5 rounded-xl text-[11px] shrink-0 tabular-nums">
                            Total rows: {dynamicTotalRows}
                          </div>
                        </div>

                        <div className="space-y-1.5 bg-white border border-slate-200 rounded-xl p-2.5">
                          <div className="text-[10px] font-bold text-slate-600">
                            Rows per Section (total cannot exceed 10)
                          </div>
                          {Array.from({ length: dynamicSectionsCount }).map(
                            (_, sIdx) => (
                              <div
                                key={sIdx}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="font-bold text-slate-700">
                                  Section {sIdx + 1}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={1}
                                    max={10}
                                    value={dynamicRowsPerSection}
                                    onChange={(e) =>
                                      updateSelectedAction({
                                        rowsPerSection: Math.max(
                                          1,
                                          Math.min(10, Number(e.target.value) || 1)
                                        ),
                                      })
                                    }
                                    className="w-16 border border-slate-200 rounded-lg px-2 py-1 bg-white font-mono text-center tabular-nums"
                                  />
                                  <span className="text-slate-500 text-[10px]">
                                    rows
                                  </span>
                                </div>
                              </div>
                            )
                          )}
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10px] font-bold text-slate-700">
                            JSON Response Filter Keys
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            <input
                              type="text"
                              value={selectedAction.sectionTitleKey ?? "section_title"}
                              onChange={(e) =>
                                updateSelectedAction({
                                  sectionTitleKey: e.target.value,
                                })
                              }
                              placeholder="section_title"
                              className="border border-slate-200 rounded-lg p-1.5 bg-white font-mono text-[10px]"
                            />
                            <input
                              type="text"
                              value={selectedAction.titleKey ?? "title"}
                              onChange={(e) =>
                                updateSelectedAction({ titleKey: e.target.value })
                              }
                              placeholder="item_title *"
                              className="border border-slate-200 rounded-lg p-1.5 bg-white font-mono text-[10px]"
                            />
                            <input
                              type="text"
                              value={selectedAction.descKey ?? "description"}
                              onChange={(e) =>
                                updateSelectedAction({ descKey: e.target.value })
                              }
                              placeholder="item_desc"
                              className="border border-slate-200 rounded-lg p-1.5 bg-white font-mono text-[10px]"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[10px] font-bold text-slate-700">
                            Fetch Data From Variable:
                          </label>
                          <input
                            type="text"
                            value={selectedAction.sourcePath ?? "api_response"}
                            onChange={(e) =>
                              updateSelectedAction({ sourcePath: e.target.value })
                            }
                            placeholder="api_response or api_response.items"
                            className="w-full border border-slate-200 rounded-lg p-1.5 bg-white font-mono text-[11px]"
                          />
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-2 space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-700">
                            <span>Output Ports Preview</span>
                            <span className="bg-[#f3f7f5] px-1.5 py-0.5 rounded font-mono tabular-nums">
                              {dynamicTotalRows} row{dynamicTotalRows === 1 ? "" : "s"}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            id: {selectedAction.idKey || "id"} • title:{" "}
                            {selectedAction.titleKey || "title"} • desc:{" "}
                            {selectedAction.descKey || "description"}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 text-[11px] text-emerald-950 leading-relaxed flex items-start gap-2">
                        <span className="text-emerald-700 font-bold mt-0.5">ⓘ</span>
                        <span>
                          Configure <strong>{activeEditNode.title || "Node"}</strong> for
                          WhatsApp Cloud API. Supports variables, validation rules, API
                          responses, and interactive payloads.
                        </span>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Node Title:
                        </label>
                        <input
                          type="text"
                          value={activeEditNode.title}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Enter node title"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Header Text{" "}
                          <span className="text-slate-400 font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={activeEditNode.headerText || ""}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              headerText: e.target.value,
                            })
                          }
                          placeholder="The header name of the node."
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white text-[11px]"
                        />
                      </div>

                      {activeMediaKind !== "none" && (
                        <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-[#f3f7f5]">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-700 capitalize">
                              {activeMediaKind} Preview
                            </span>
                            <button
                              type="button"
                              title="Remove media"
                              onClick={() => {
                                updateSelectedAction({ mediaKind: "none" });
                                updateNodeByKey(activeEditNode.nodeKey, {
                                  mediaId: "",
                                  mediaUrl: "",
                                  mediaName: "",
                                });
                              }}
                              className="border border-rose-300 text-rose-600 hover:bg-rose-50 px-2 py-0.5 rounded-lg font-bold text-[11px] cursor-pointer bg-white"
                            >
                              ✕
                            </button>
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*,video/*,audio/*,application/pdf,.doc,.docx"
                              disabled={uploadingMedia}
                              onChange={(e) =>
                                handleMediaUpload(e, activeEditNode.nodeKey)
                              }
                              className="hidden"
                            />
                            <button
                              type="button"
                              disabled={uploadingMedia}
                              onClick={() => fileInputRef.current?.click()}
                              className="border border-slate-200 hover:bg-emerald-50 bg-white text-slate-800 font-bold px-3 py-1.5 rounded-xl cursor-pointer shrink-0"
                            >
                              {uploadingMedia ? "Uploading..." : "Choose File"}
                            </button>
                            <span className="text-[11px] text-slate-500 truncate">
                              {activeEditNode.mediaName || "No file chosen"}
                            </span>
                          </div>

                          <textarea
                            rows={2}
                            value={activeEditNode.mediaId || activeEditNode.mediaUrl || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              updateNodeByKey(activeEditNode.nodeKey, {
                                mediaId: val,
                                mediaUrl: val,
                              });
                            }}
                            placeholder="Paste media link, Meta media ID, or {{variable}}"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-[11px]"
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 rounded-xl px-2.5 py-1.5 bg-[#f3f7f5]">
                          <div className="flex items-center gap-2 font-bold text-slate-700">
                            <button
                              type="button"
                              title="Bold"
                              onClick={() => wrapBodySelection("*", "*")}
                              className="hover:text-emerald-700 px-1 cursor-pointer"
                            >
                              B
                            </button>
                            <button
                              type="button"
                              title="Italic"
                              onClick={() => wrapBodySelection("_", "_")}
                              className="italic hover:text-emerald-700 px-1 cursor-pointer"
                            >
                              I
                            </button>
                            <button
                              type="button"
                              title="Strikethrough"
                              onClick={() => wrapBodySelection("~", "~")}
                              className="line-through hover:text-emerald-700 px-1 cursor-pointer"
                            >
                              S
                            </button>
                            <button
                              type="button"
                              title="Monospace"
                              onClick={() => wrapBodySelection("```", "```")}
                              className="font-mono hover:text-emerald-700 px-1 cursor-pointer"
                            >
                              &lt;/&gt;
                            </button>
                            <button
                              type="button"
                              title="Emoji"
                              onClick={() => insertTokenIntoBody("😊")}
                              className="hover:text-emerald-700 px-1 cursor-pointer"
                            >
                              ☺
                            </button>
                          </div>

                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                insertTokenIntoBody(e.target.value);
                                e.target.value = "";
                              }
                            }}
                            className="border border-emerald-400 text-[#043629] rounded-lg px-2 py-1 text-[11px] font-bold bg-white cursor-pointer"
                          >
                            <option value="">Select Variable</option>
                            {SYSTEM_VARIABLES.map((v) => (
                              <option key={v.token} value={v.token}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <textarea
                          ref={bodyTextareaRef}
                          rows={4}
                          maxLength={1024}
                          value={activeEditNode.bodyText}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              bodyText: e.target.value.slice(0, 1024),
                            })
                          }
                          placeholder="Enter question or message text"
                          className="w-full border border-slate-200 rounded-xl p-2.5 bg-white"
                        />

                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>Supports {"{{variables}}"} and formatting.</span>
                          <span className="font-mono tabular-nums">
                            {(activeEditNode.bodyText || "").length}/1024
                          </span>
                        </div>

                        {(activeEditNode.bodyText || activeEditNode.footerText) && (
                          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5 text-[11px] text-slate-700 space-y-1">
                            <div className="text-[10px] font-bold text-emerald-900">
                              Resolved Preview ({livePreviewVars.profilename}):
                            </div>
                            <div className="whitespace-pre-wrap">
                              {renderTemplateText(
                                activeEditNode.bodyText || "",
                                livePreviewVars
                              )}
                            </div>
                            {activeEditNode.footerText && (
                              <div className="text-[10px] text-slate-500 pt-0.5 border-t border-emerald-200/70">
                                {renderTemplateText(
                                  activeEditNode.footerText,
                                  livePreviewVars
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {[
                          { kind: "none", icon: "✉", title: "Text Only" },
                          { kind: "image", icon: "🖼", title: "Image" },
                          { kind: "document", icon: "📄", title: "Document" },
                          { kind: "audio", icon: "🎵", title: "Audio" },
                          { kind: "video", icon: "🎥", title: "Video" },
                        ].map((item) => (
                          <button
                            key={item.kind}
                            type="button"
                            title={item.title}
                            onClick={() => {
                              updateSelectedAction({ mediaKind: item.kind });
                              if (item.kind !== "none") {
                                updateNodeByKey(activeEditNode.nodeKey, {
                                  mediaType: item.kind,
                                });
                              }
                            }}
                            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
                              activeMediaKind === item.kind
                                ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                                : "bg-white border-slate-200 text-slate-600"
                            }`}
                          >
                            {item.icon}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">
                          Footer{" "}
                          <span className="text-slate-400 font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={activeEditNode.footerText || ""}
                          onChange={(e) =>
                            updateNodeByKey(activeEditNode.nodeKey, {
                              footerText: e.target.value,
                            })
                          }
                          placeholder="Enter footer text (max 60 chars)"
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                        />
                      </div>
                    </>
                  )}

                  {activeEditNode.messageType === "ACTION_BUTTON" && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateSelectedAction({ ctaType: "URL" })}
                          className={`px-3 py-1.5 rounded-xl font-extrabold border cursor-pointer ${
                            (selectedAction.ctaType || "URL") === "URL"
                              ? "bg-[#043629] text-white border-[#043629]"
                              : "bg-white text-slate-700 border-slate-200"
                          }`}
                        >
                          🔗 URL Button
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSelectedAction({ ctaType: "CALL" })}
                          className={`px-3 py-1.5 rounded-xl font-extrabold border cursor-pointer ${
                            selectedAction.ctaType === "CALL"
                              ? "bg-[#043629] text-white border-[#043629]"
                              : "bg-white text-slate-700 border-slate-200"
                          }`}
                        >
                          📞 Call Button
                        </button>
                      </div>

                      {(selectedAction.ctaType || "URL") === "URL" ? (
                        <div className="space-y-2 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                          <input
                            type="text"
                            value={selectedAction.urlButtonText || ""}
                            onChange={(e) =>
                              updateSelectedAction({ urlButtonText: e.target.value })
                            }
                            placeholder="Button text (e.g. Visit Website)"
                            className="w-full border border-slate-200 rounded-xl px-3 py-1.5 bg-white"
                          />
                          <input
                            type="text"
                            value={selectedAction.urlButtonLink || ""}
                            onChange={(e) =>
                              updateSelectedAction({ urlButtonLink: e.target.value })
                            }
                            placeholder="https://example.com"
                            className="w-full border border-slate-200 rounded-xl px-3 py-1.5 bg-white font-mono"
                          />
                        </div>
                      ) : (
                        <div className="space-y-2 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                          <input
                            type="text"
                            value={selectedAction.callButtonText || ""}
                            onChange={(e) =>
                              updateSelectedAction({ callButtonText: e.target.value })
                            }
                            placeholder="Button text (e.g. Call Now)"
                            className="w-full border border-slate-200 rounded-xl px-3 py-1.5 bg-white"
                          />
                          <input
                            type="text"
                            value={selectedAction.callPhoneNumber || ""}
                            onChange={(e) =>
                              updateSelectedAction({ callPhoneNumber: e.target.value })
                            }
                            placeholder="+919876543210"
                            className="w-full border border-slate-200 rounded-xl px-3 py-1.5 bg-white font-mono"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {activeEditNode.messageType === "MULTI_LIST" && (
                    <div className="space-y-2.5 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Menu Label Text (max 20 chars):
                        </label>
                        <input
                          type="text"
                          maxLength={20}
                          value={selectedOptions.buttonText || ""}
                          onChange={(e) =>
                            updateSelectedOptions({
                              buttonText: e.target.value.slice(0, 20),
                            })
                          }
                          placeholder="e.g. Select Option"
                          className="w-full border border-slate-200 rounded-xl p-1.5 bg-white"
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700 text-[11px] tabular-nums">
                          Sections ({multiListSections.length}/10) • Rows (
                          {totalMultiListRows}/10)
                        </span>
                        {multiListSections.length < 10 && totalMultiListRows < 10 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextSecs = [
                                ...multiListSections,
                                {
                                  title: `Section ${multiListSections.length + 1}`,
                                  rows: [
                                    {
                                      id: `row_${Date.now()}`,
                                      title: `Option ${totalMultiListRows + 1}`,
                                      description: "",
                                      nextNodeKey: "",
                                    },
                                  ],
                                },
                              ];
                              updateSelectedOptions({ sections: nextSecs });
                            }}
                            className="bg-[#043629] hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] cursor-pointer"
                          >
                            + Section
                          </button>
                        )}
                      </div>

                      {multiListSections.map((sec, sIdx) => (
                        <div
                          key={sIdx}
                          className="space-y-2 bg-white p-2.5 rounded-xl border border-slate-200"
                        >
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              maxLength={24}
                              value={sec.title}
                              onChange={(e) => {
                                const nextSecs = [...multiListSections];
                                nextSecs[sIdx] = {
                                  ...nextSecs[sIdx],
                                  title: e.target.value.slice(0, 24),
                                };
                                updateSelectedOptions({ sections: nextSecs });
                              }}
                              placeholder={`Section ${sIdx + 1} Title`}
                              className="flex-1 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold"
                            />
                            <button
                              type="button"
                              title="Add Row"
                              onClick={() => {
                                if (totalMultiListRows >= 10) return;
                                const nextSecs = [...multiListSections];
                                const curRows = nextSecs[sIdx].rows || [];
                                nextSecs[sIdx] = {
                                  ...nextSecs[sIdx],
                                  rows: [
                                    ...curRows,
                                    {
                                      id: `row_${sIdx}_${curRows.length + 1}`,
                                      title: `Item ${curRows.length + 1}`,
                                      description: "",
                                      nextNodeKey: "",
                                    },
                                  ],
                                };
                                updateSelectedOptions({ sections: nextSecs });
                              }}
                              className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold cursor-pointer"
                            >
                              +
                            </button>
                            {multiListSections.length > 1 && (
                              <button
                                type="button"
                                title="Delete Section"
                                onClick={() => {
                                  const nextSecs = multiListSections.filter(
                                    (_, i) => i !== sIdx
                                  );
                                  updateSelectedOptions({ sections: nextSecs });
                                }}
                                className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-bold cursor-pointer"
                              >
                                🗑
                              </button>
                            )}
                          </div>

                          {(sec.rows || []).map((row, rIdx) => (
                            <div
                              key={row.id || rIdx}
                              className="space-y-1 bg-[#f3f7f5] p-2 rounded-lg border border-slate-200/70"
                            >
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  maxLength={24}
                                  value={row.title}
                                  onChange={(e) => {
                                    const nextSecs = [...multiListSections];
                                    const nextRows = [...(nextSecs[sIdx].rows || [])];
                                    nextRows[rIdx] = {
                                      ...nextRows[rIdx],
                                      title: e.target.value.slice(0, 24),
                                    };
                                    nextSecs[sIdx] = {
                                      ...nextSecs[sIdx],
                                      rows: nextRows,
                                    };
                                    updateSelectedOptions({ sections: nextSecs });
                                  }}
                                  placeholder="Row title (max 24)"
                                  className="flex-1 border border-slate-200 rounded-lg px-2 py-1 bg-white text-[11px]"
                                />
                                {(sec.rows || []).length > 1 && (
                                  <button
                                    type="button"
                                    title="Delete Row"
                                    onClick={() => {
                                      const nextSecs = [...multiListSections];
                                      nextSecs[sIdx] = {
                                        ...nextSecs[sIdx],
                                        rows: (nextSecs[sIdx].rows || []).filter(
                                          (_, i) => i !== rIdx
                                        ),
                                      };
                                      updateSelectedOptions({ sections: nextSecs });
                                    }}
                                    className="text-rose-600 hover:bg-rose-50 rounded font-bold px-1.5 py-0.5 cursor-pointer"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  maxLength={72}
                                  value={row.description || ""}
                                  onChange={(e) => {
                                    const nextSecs = [...multiListSections];
                                    const nextRows = [...(nextSecs[sIdx].rows || [])];
                                    nextRows[rIdx] = {
                                      ...nextRows[rIdx],
                                      description: e.target.value.slice(0, 72),
                                    };
                                    nextSecs[sIdx] = {
                                      ...nextSecs[sIdx],
                                      rows: nextRows,
                                    };
                                    updateSelectedOptions({ sections: nextSecs });
                                  }}
                                  placeholder="Description (optional)"
                                  className="border border-slate-200 rounded-lg px-2 py-1 bg-white text-[10px]"
                                />
                                <div className="flex items-center gap-1">
                                  <select
                                    value={row.nextNodeKey || ""}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === "__CREATE_NEW__") {
                                        setQuickRowStepTarget({ sIdx, rIdx });
                                        setQuickRowStepTitle(
                                          `${row.title || "Option"} Reply`
                                        );
                                        setQuickRowStepBody(
                                          `You selected "${
                                            row.title || "{{user_answer}}"
                                          }".`
                                        );
                                        return;
                                      }
                                      const nextSecs = [...multiListSections];
                                      const nextRows = [...(nextSecs[sIdx].rows || [])];
                                      nextRows[rIdx] = {
                                        ...nextRows[rIdx],
                                        nextNodeKey: val,
                                      };
                                      nextSecs[sIdx] = {
                                        ...nextSecs[sIdx],
                                        rows: nextRows,
                                      };
                                      updateSelectedOptions({ sections: nextSecs });
                                      if (val) {
                                        addConnectionEdge(activeEditNode.nodeKey, val);
                                      }
                                    }}
                                    className="flex-1 border border-slate-200 rounded-lg px-2 py-1 bg-white text-[10px]"
                                  >
                                    <option value="">Next Step</option>
                                    {nodes
                                      .filter((n) => n.nodeKey !== activeEditNode.nodeKey)
                                      .map((n) => (
                                        <option key={n.nodeKey} value={n.nodeKey}>
                                          → {n.title}
                                        </option>
                                      ))}
                                    <option value="__CREATE_NEW__">
                                      + Create New Button / Step...
                                    </option>
                                  </select>
                                  <button
                                    type="button"
                                    title="Create new next step for this row"
                                    onClick={() => {
                                      setQuickRowStepTarget({ sIdx, rIdx });
                                      setQuickRowStepTitle(
                                        `${row.title || "Option"} Reply`
                                      );
                                      setQuickRowStepBody(
                                        `You selected "${
                                          row.title || "{{user_answer}}"
                                        }".`
                                      );
                                    }}
                                    className="px-1.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer shrink-0"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>

                              {quickRowStepTarget?.sIdx === sIdx &&
                                quickRowStepTarget?.rIdx === rIdx && (
                                  <div className="mt-1.5 p-2 rounded-lg bg-emerald-50/80 border border-emerald-200 space-y-1.5">
                                    <div className="flex items-center justify-between text-[10px] font-bold text-emerald-950">
                                      <span>
                                        New Next Step for &quot;{row.title}&quot;
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setQuickRowStepTarget(null)}
                                        className="text-slate-500 hover:text-rose-600 cursor-pointer"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                    <input
                                      type="text"
                                      value={quickRowStepTitle}
                                      onChange={(e) => setQuickRowStepTitle(e.target.value)}
                                      placeholder="Step / Button Name"
                                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white text-[10px]"
                                    />
                                    <textarea
                                      rows={2}
                                      value={quickRowStepBody}
                                      onChange={(e) => setQuickRowStepBody(e.target.value)}
                                      placeholder="Reply message when user clicks this option"
                                      className="w-full border border-slate-200 rounded p-1.5 bg-white text-[10px]"
                                    />
                                    <div className="flex justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setQuickRowStepTarget(null)}
                                        className="px-2 py-1 rounded border border-slate-200 bg-white text-[10px] font-semibold cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const created = createDefaultNode(
                                            "SEND_MESSAGE",
                                            nodes.length,
                                            activeEditNode.nodeKey
                                          );
                                          created.title =
                                            quickRowStepTitle.trim() ||
                                            `${row.title || "Option"} Reply`;
                                          created.bodyText =
                                            quickRowStepBody.trim() ||
                                            `You selected ${row.title}`;
                                          created.posX =
                                            (activeEditNode.posX ?? 435) + 290;
                                          created.posY =
                                            (activeEditNode.posY ?? 165) +
                                            (sIdx * 3 + rIdx) * 95;

                                          const nextSecs = [...multiListSections];
                                          const nextRows = [
                                            ...(nextSecs[sIdx].rows || []),
                                          ];
                                          nextRows[rIdx] = {
                                            ...nextRows[rIdx],
                                            nextNodeKey: created.nodeKey,
                                          };
                                          nextSecs[sIdx] = {
                                            ...nextSecs[sIdx],
                                            rows: nextRows,
                                          };

                                          const updatedOptionsJson = JSON.stringify({
                                            ...selectedOptions,
                                            sections: nextSecs,
                                          });

                                          const newEdge: FlowEdgeConnection = {
                                            id: `${activeEditNode.nodeKey}__${created.nodeKey}`,
                                            fromKey: activeEditNode.nodeKey,
                                            toKey: created.nodeKey,
                                          };
                                          const nextEdges = [...edges, newEdge];

                                          setEdges(nextEdges);
                                          setNodes((prev) =>
                                            syncNextNodeKeysWithEdges(
                                              [
                                                ...prev.map((n) =>
                                                  n.nodeKey === activeEditNode.nodeKey
                                                    ? {
                                                        ...n,
                                                        optionsJson: updatedOptionsJson,
                                                      }
                                                    : n
                                                ),
                                                created,
                                              ],
                                              nextEdges
                                            )
                                          );
                                          setQuickRowStepTarget(null);
                                        }}
                                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                      >
                                        + Create &amp; Link
                                      </button>
                                    </div>
                                  </div>
                                )}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}

                  {showsVariableValidator && (
                    <div className="space-y-2.5 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Save answer in a variable:
                        </label>
                        <input
                          type="text"
                          value={
                            selectedAction.saveAsVariable ||
                            (activeEditNode.messageType === "LOCATION_REQUEST"
                              ? "customer_location"
                              : "user_answer")
                          }
                          onChange={(e) =>
                            updateSelectedAction({
                              saveAsVariable: e.target.value.replace(
                                /[^a-zA-Z0-9_]/g,
                                ""
                              ),
                            })
                          }
                          placeholder="e.g. customer_name (letters, numbers, _)"
                          className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Variable validator:
                        </label>
                        <select
                          value={
                            selectedAction.validationType ||
                            (activeEditNode.messageType === "LOCATION_REQUEST"
                              ? "LOCATION"
                              : "TEXT")
                          }
                          onChange={(e) =>
                            updateSelectedAction({ validationType: e.target.value })
                          }
                          className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-bold"
                        >
                          <option value="TEXT">Text</option>
                          <option value="NUMBER">Number</option>
                          <option value="EMAIL">Email</option>
                          <option value="PHONE">Phone Number</option>
                          <option value="URL">URL</option>
                          <option value="LOCATION">Location</option>
                          <option value="IMAGE">Image</option>
                          <option value="VIDEO">Video</option>
                          <option value="AUDIO">Audio</option>
                          <option value="FILE">File</option>
                          <option value="CUSTOM_RANGE">Custom Range (min:max)</option>
                        </select>
                      </div>

                      {selectedAction.validationType === "CUSTOM_RANGE" && (
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Range (e.g. 1:100)
                          </label>
                          <input
                            type="text"
                            value={selectedAction.customRange || ""}
                            onChange={(e) =>
                              updateSelectedAction({ customRange: e.target.value })
                            }
                            placeholder="1:100"
                            className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Error Message:
                        </label>
                        <input
                          type="text"
                          value={selectedAction.retryMessage || ""}
                          onChange={(e) =>
                            updateSelectedAction({ retryMessage: e.target.value })
                          }
                          placeholder="Please enter a valid response."
                          className="w-full border border-slate-200 rounded-xl p-1.5 bg-white"
                        />
                      </div>
                    </div>
                  )}

                  {activeEditNode.messageType === "QUESTION_BUTTON" && (
                    <div className="space-y-2 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700 tabular-nums">
                          Buttons ({questionButtons.length}/3)
                        </span>
                        {questionButtons.length < 3 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextIndex = questionButtons.length + 1;
                              updateSelectedOptions({
                                buttons: [
                                  ...questionButtons,
                                  {
                                    id: `btn_${Date.now()}_${nextIndex}`,
                                    title: `Option ${nextIndex}`,
                                    nextNodeKey: "",
                                  },
                                ],
                              });
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] cursor-pointer"
                          >
                            + Add Button
                          </button>
                        )}
                      </div>
                      {questionButtons.map((btn, idx) => (
                        <div
                          key={btn.id || idx}
                          className="grid grid-cols-12 gap-1.5 items-center"
                        >
                          <input
                            type="text"
                            maxLength={20}
                            value={btn.title}
                            onChange={(e) => {
                              const nextBtns = [...questionButtons];
                              nextBtns[idx] = {
                                ...nextBtns[idx],
                                title: e.target.value.slice(0, 20),
                              };
                              updateSelectedOptions({ buttons: nextBtns });
                            }}
                            placeholder={`Option ${idx + 1}`}
                            className="col-span-5 border border-slate-200 rounded-lg p-1.5 bg-white text-[11px]"
                          />
                          <select
                            value={btn.nextNodeKey || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              const nextBtns = [...questionButtons];
                              nextBtns[idx] = {
                                ...nextBtns[idx],
                                nextNodeKey: val,
                              };
                              updateSelectedOptions({ buttons: nextBtns });
                              if (val) {
                                addConnectionEdge(activeEditNode.nodeKey, val);
                              }
                            }}
                            className="col-span-5 border border-slate-200 rounded-lg p-1.5 bg-white text-[11px]"
                          >
                            <option value="">Next Step</option>
                            {nodes
                              .filter((n) => n.nodeKey !== activeEditNode.nodeKey)
                              .map((n) => (
                                <option key={n.nodeKey} value={n.nodeKey}>
                                  → {n.title}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            title="Delete Button"
                            disabled={questionButtons.length <= 1}
                            onClick={() => {
                              if (questionButtons.length <= 1) return;
                              const nextBtns = questionButtons.filter(
                                (_, i) => i !== idx
                              );
                              updateSelectedOptions({ buttons: nextBtns });
                            }}
                            className="col-span-2 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            🗑
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeEditNode.messageType === "SEND_CAROUSEL" && (
                    <div className="space-y-2.5 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700 text-[11px] tabular-nums">
                          Carousel Cards ({carouselCards.length}/10)
                        </span>
                        {carouselCards.length < 10 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextNum = carouselCards.length + 1;
                              updateSelectedOptions({
                                cards: [
                                  ...carouselCards,
                                  {
                                    id: `card_${Date.now()}_${nextNum}`,
                                    mediaUrl: "",
                                    bodyText: `Card ${nextNum}`,
                                    buttonId: `card_${nextNum}_btn`,
                                    buttonTitle: "Select",
                                    buttonUrl: "",
                                    nextNodeKey: "",
                                  },
                                ],
                              });
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] cursor-pointer"
                          >
                            + Add Card
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={selectedAction.headerMediaType || "image"}
                          onChange={(e) =>
                            updateSelectedAction({ headerMediaType: e.target.value })
                          }
                          className="border border-slate-200 rounded-xl p-1.5 bg-white"
                        >
                          <option value="image">Image Cards</option>
                          <option value="video">Video Cards</option>
                        </select>
                        <select
                          value={selectedAction.buttonType || "1 Quick Reply"}
                          onChange={(e) =>
                            updateSelectedAction({ buttonType: e.target.value })
                          }
                          className="border border-slate-200 rounded-xl p-1.5 bg-white"
                        >
                          <option value="1 Quick Reply">1 Quick Reply</option>
                          <option value="1 URL Button">1 URL Button</option>
                        </select>
                      </div>

                      {carouselCards.map((card, idx) => (
                        <div
                          key={card.id || idx}
                          className="space-y-1.5 bg-white p-2.5 rounded-xl border border-slate-200"
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-600">
                            <span>Card #{idx + 1}</span>
                            {carouselCards.length > 1 && (
                              <button
                                type="button"
                                title="Delete Card"
                                onClick={() => {
                                  const nextCards = carouselCards.filter(
                                    (_, i) => i !== idx
                                  );
                                  updateSelectedOptions({ cards: nextCards });
                                }}
                                className="text-rose-600 hover:bg-rose-50 px-1.5 py-0.5 rounded font-bold cursor-pointer"
                              >
                                🗑 Delete
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={card.mediaUrl || ""}
                            onChange={(e) => {
                              const nextCards = [...carouselCards];
                              nextCards[idx] = {
                                ...nextCards[idx],
                                mediaUrl: e.target.value,
                              };
                              updateSelectedOptions({ cards: nextCards });
                            }}
                            placeholder="Card image/video URL"
                            className="w-full border border-slate-200 rounded-lg p-1.5 font-mono text-[11px]"
                          />
                          <input
                            type="text"
                            value={card.bodyText || ""}
                            onChange={(e) => {
                              const nextCards = [...carouselCards];
                              nextCards[idx] = {
                                ...nextCards[idx],
                                bodyText: e.target.value,
                              };
                              updateSelectedOptions({ cards: nextCards });
                            }}
                            placeholder="Card body text"
                            className="w-full border border-slate-200 rounded-lg p-1.5 text-[11px]"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              value={card.buttonTitle || ""}
                              onChange={(e) => {
                                const nextCards = [...carouselCards];
                                nextCards[idx] = {
                                  ...nextCards[idx],
                                  buttonTitle: e.target.value.slice(0, 20),
                                };
                                updateSelectedOptions({ cards: nextCards });
                              }}
                              placeholder="Button label"
                              className="border border-slate-200 rounded-lg p-1.5 text-[11px]"
                            />
                            {selectedAction.buttonType === "1 URL Button" ? (
                              <input
                                type="text"
                                value={card.buttonUrl || ""}
                                onChange={(e) => {
                                  const nextCards = [...carouselCards];
                                  nextCards[idx] = {
                                    ...nextCards[idx],
                                    buttonUrl: e.target.value,
                                  };
                                  updateSelectedOptions({ cards: nextCards });
                                }}
                                placeholder="https://..."
                                className="border border-slate-200 rounded-lg p-1.5 font-mono text-[11px]"
                              />
                            ) : (
                              <select
                                value={card.nextNodeKey || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const nextCards = [...carouselCards];
                                  nextCards[idx] = {
                                    ...nextCards[idx],
                                    nextNodeKey: val,
                                  };
                                  updateSelectedOptions({ cards: nextCards });
                                  if (val) {
                                    addConnectionEdge(activeEditNode.nodeKey, val);
                                  }
                                }}
                                className="border border-slate-200 rounded-lg p-1.5 text-[11px]"
                              >
                                <option value="">Next Step</option>
                                {nodes
                                  .filter((n) => n.nodeKey !== activeEditNode.nodeKey)
                                  .map((n) => (
                                    <option key={n.nodeKey} value={n.nodeKey}>
                                      → {n.title}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeEditNode.messageType === "CATALOG_MESSAGE" && (
                    <div className="space-y-2 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700 text-[11px]">
                          Catalog Settings (Account / Meta)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedAction({
                              catalogSelectionMode:
                                selectedAction.catalogSelectionMode === "CUSTOM_ID"
                                  ? "DROPDOWN"
                                  : "CUSTOM_ID",
                            })
                          }
                          className="text-emerald-700 font-bold text-[10px] underline cursor-pointer"
                        >
                          {selectedAction.catalogSelectionMode === "CUSTOM_ID"
                            ? "Choose Catalog"
                            : "Enter Custom ID"}
                        </button>
                      </div>

                      <select
                        value={selectedAction.catalogMessageType || "FULL_CATALOG"}
                        onChange={(e) =>
                          updateSelectedAction({ catalogMessageType: e.target.value })
                        }
                        className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-bold"
                      >
                        <option value="FULL_CATALOG">Full Catalog</option>
                        <option value="CATALOG_WITH_THUMBNAIL">
                          Catalog with Thumbnail
                        </option>
                        <option value="SINGLE_PRODUCT">Single Product</option>
                        <option value="MULTI_PRODUCT_LIST">Multi-Product List</option>
                      </select>

                      {selectedAction.catalogSelectionMode === "CUSTOM_ID" ||
                      accountCatalogs.length === 0 ? (
                        <div className="space-y-1">
                          <input
                            type="text"
                            value={selectedAction.catalogId || activeEditNode.flowId || ""}
                            onChange={(e) => {
                              updateSelectedAction({ catalogId: e.target.value });
                              updateNodeByKey(activeEditNode.nodeKey, {
                                flowId: e.target.value,
                              });
                            }}
                            placeholder="Enter Meta Commerce Catalog ID"
                            className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                          />
                          {accountCatalogs.length === 0 && (
                            <div className="text-[10px] text-slate-500">
                              No Meta catalog auto-linked yet — paste your Commerce
                              Manager Catalog ID above or click Sync Meta Assets.
                            </div>
                          )}
                        </div>
                      ) : (
                        <select
                          value={selectedAction.catalogId || activeEditNode.flowId || ""}
                          onChange={(e) => {
                            updateSelectedAction({ catalogId: e.target.value });
                            updateNodeByKey(activeEditNode.nodeKey, {
                              flowId: e.target.value,
                            });
                          }}
                          className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-bold"
                        >
                          <option value="">-- Choose Account Catalog --</option>
                          {accountCatalogs.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name} (ID: {cat.id})
                            </option>
                          ))}
                          {(selectedAction.catalogId || activeEditNode.flowId) &&
                            !accountCatalogs.some(
                              (c) =>
                                c.id ===
                                (selectedAction.catalogId || activeEditNode.flowId)
                            ) && (
                              <option
                                value={selectedAction.catalogId || activeEditNode.flowId}
                              >
                                {selectedAction.catalogId || activeEditNode.flowId}
                              </option>
                            )}
                        </select>
                      )}

                      <input
                        type="text"
                        value={selectedAction.productRetailerId || ""}
                        onChange={(e) =>
                          updateSelectedAction({ productRetailerId: e.target.value })
                        }
                        placeholder="Product Retailer ID (optional / for single product)"
                        className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                      />
                    </div>
                  )}

                  {activeEditNode.messageType === "WEBHOOK_CONFIG" && (
                    <div className="space-y-2 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={selectedAction.method || "POST"}
                          onChange={(e) =>
                            updateSelectedAction({ method: e.target.value })
                          }
                          className="border border-slate-200 rounded-xl p-1.5 bg-white font-bold"
                        >
                          <option value="GET">GET</option>
                          <option value="POST">POST</option>
                          <option value="PUT">PUT</option>
                          <option value="PATCH">PATCH</option>
                          <option value="DELETE">DELETE</option>
                        </select>
                        <input
                          type="text"
                          value={selectedAction.url || ""}
                          onChange={(e) =>
                            updateSelectedAction({ url: e.target.value })
                          }
                          placeholder="https://api.example.com"
                          className="col-span-2 border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                        />
                      </div>

                      <textarea
                        rows={2}
                        value={selectedAction.headersJson || ""}
                        onChange={(e) =>
                          updateSelectedAction({ headersJson: e.target.value })
                        }
                        placeholder='Headers JSON (e.g. {"Authorization":"Bearer ..."})'
                        className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                      />

                      <textarea
                        rows={3}
                        value={selectedAction.bodyJson || ""}
                        onChange={(e) =>
                          updateSelectedAction({ bodyJson: e.target.value })
                        }
                        placeholder="Custom JSON body (%sender%, %waba_number%, %profile_name%, %text_message%)"
                        className="w-full border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={selectedAction.responseVariable || "api_response"}
                          onChange={(e) =>
                            updateSelectedAction({ responseVariable: e.target.value })
                          }
                          placeholder="Save response var"
                          className="border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                        />
                        <input
                          type="text"
                          value={selectedAction.extractPath || ""}
                          onChange={(e) =>
                            updateSelectedAction({ extractPath: e.target.value })
                          }
                          placeholder="Extract JSON key (e.g. data.id)"
                          className="border border-slate-200 rounded-xl p-1.5 bg-white font-mono"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedAction.reuseResponse)}
                            onChange={(e) =>
                              updateSelectedAction({ reuseResponse: e.target.checked })
                            }
                            className="accent-emerald-600"
                          />
                          <span>Cache Response</span>
                        </label>

                        {selectedAction.reuseResponse && (
                          <select
                            value={selectedAction.cacheDuration || "15 minutes"}
                            onChange={(e) =>
                              updateSelectedAction({ cacheDuration: e.target.value })
                            }
                            className="border border-slate-200 rounded-lg px-2 py-1 bg-white text-[11px]"
                          >
                            <option value="15 minutes">15 minutes</option>
                            <option value="30 minutes">30 minutes</option>
                            <option value="1 hour">1 hour</option>
                            <option value="6 hours">6 hours</option>
                            <option value="12 hours">12 hours</option>
                            <option value="24 hours">24 hours</option>
                          </select>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-black text-slate-800 tabular-nums">
                      Connected Arrows (
                      {edges.filter((e) => e.fromKey === activeEditNode.nodeKey).length})
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const toKey = e.target.value;
                          if (toKey) {
                            addConnectionEdge(activeEditNode.nodeKey, toKey);
                            e.target.value = "";
                          }
                        }}
                        className="flex-1 border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-[11px] font-bold text-slate-700"
                      >
                        <option value="">+ Connect arrow to node...</option>
                        {nodes
                          .filter((n) => n.nodeKey !== activeEditNode.nodeKey)
                          .map((n) => (
                            <option key={n.nodeKey} value={n.nodeKey}>
                              → {n.title || n.nodeKey}
                            </option>
                          ))}
                      </select>
                    </div>

                    {edges.filter((e) => e.fromKey === activeEditNode.nodeKey).length ===
                    0 ? (
                      <div className="text-[11px] text-slate-400">
                        Drag or click the green dot (●) on the card, or select a target
                        node above to add an arrow.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {edges
                          .filter((e) => e.fromKey === activeEditNode.nodeKey)
                          .map((edge) => (
                            <div
                              key={edge.id}
                              className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
                            >
                              <span className="text-[11px] font-bold text-slate-700">
                                → {getNodeLabelByKey(edge.toKey)}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeEdgeById(edge.id)}
                                className="text-rose-600 hover:underline font-bold text-[11px] cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-white">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickRowStepTarget(null);
                      setEditNodeDrawerKey(null);
                    }}
                    className="border border-slate-200 hover:bg-[#f3f7f5] text-slate-800 font-bold px-4 py-2 rounded-xl cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      persistFlowState({
                        actionLabel: "Node changes saved to database",
                        closeEditDrawerOnSuccess: true,
                      })
                    }
                    className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            )}

            {testDrawerOpen && (
              <div className="fixed inset-y-0 right-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col justify-between">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between relative">
                  <div
                    className="absolute inset-x-0 top-0 h-1"
                    style={{
                      background:
                        "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
                    }}
                  />
                  <h3 className="text-sm font-black text-slate-950 pt-0.5">
                    Live Flow Tester &amp; Logs
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTestDrawerOpen(false)}
                    className="text-slate-400 hover:text-slate-700 font-bold px-2 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={testPhoneNumber}
                      onChange={(e) => setTestPhoneNumber(e.target.value)}
                      placeholder="919876543210"
                      className="border border-slate-200 rounded-xl p-2 bg-[#f3f7f5] font-mono"
                    />
                    <input
                      type="text"
                      value={testCustomerName}
                      onChange={(e) => setTestCustomerName(e.target.value)}
                      placeholder="Profile Name"
                      className="border border-slate-200 rounded-xl p-2 bg-[#f3f7f5]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={testInputText}
                      onChange={(e) => setTestInputText(e.target.value)}
                      placeholder="Incoming text (e.g. hi)"
                      className="flex-1 border border-slate-200 rounded-xl p-2 bg-[#f3f7f5]"
                    />
                    <button
                      type="button"
                      disabled={testingNow}
                      onClick={() => handleRunLiveTest()}
                      className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
                    >
                      {testingNow ? "Testing..." : "Run"}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-600">
                      Test Variables JSON (optional, e.g. api_response for Dynamic List):
                    </label>
                    <textarea
                      rows={4}
                      value={testCustomVarsJson}
                      onChange={(e) => setTestCustomVarsJson(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl p-2 bg-[#f3f7f5] font-mono text-[10px]"
                    />
                  </div>

                  {multiListQuickRows.length > 0 && (
                    <div className="space-y-1.5 bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold text-emerald-950">
                        Simulate Multi List Option Selection:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {multiListQuickRows.map((r, idx) => (
                          <button
                            key={r.id || idx}
                            type="button"
                            disabled={testingNow}
                            onClick={() => {
                              setTestInputText(r.title);
                              handleRunLiveTest(r.title);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-600 hover:text-white text-emerald-900 border border-emerald-300 font-semibold text-[10px] cursor-pointer transition"
                          >
                            {r.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {testResult && (
                    <pre className="bg-[#043629] text-emerald-200 rounded-xl p-3 font-mono text-[10px] overflow-x-auto">
                      {JSON.stringify(testResult, null, 2)}
                    </pre>
                  )}

                  <div className="space-y-1.5">
                    {executionLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-2.5 rounded-xl bg-[#f3f7f5] border border-slate-200 text-[11px]"
                      >
                        <div className="font-bold text-slate-900">{log.summary}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {log.customerPhone} • {log.status}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {flowModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitFlowModal}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between relative">
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={{
                  background:
                    "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
                }}
              />
              <h3 className="text-sm font-black text-slate-950 pt-0.5">
                Chatbot Flow
              </h3>
              <button
                type="button"
                onClick={() => setFlowModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="block font-bold text-slate-700">
                  Bot Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={modalBotName}
                  onChange={(e) => setModalBotName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-700">
                  Channel Number <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={modalChannelNumber}
                  onChange={(e) => {
                    const val = e.target.value;
                    setModalChannelNumber(val);
                    const matched = wabaAccounts.find(
                      (a) =>
                        getChannelDisplayValue(a) === val ||
                        a.displayPhone === val ||
                        a.phoneNumberId === val ||
                        a.wabaId === val
                    );
                    if (matched) {
                      setModalWabaId(matched.wabaId);
                      setModalPhoneNumberId(matched.phoneNumberId);
                    }
                  }}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-semibold"
                >
                  <option value="">-- Select Channel --</option>
                  {wabaAccounts.map((acc) => {
                    const optVal = getChannelDisplayValue(acc);
                    if (!optVal) return null;
                    return (
                      <option key={acc.id} value={optVal}>
                        {getChannelOptionLabel(acc)}
                      </option>
                    );
                  })}
                  {modalChannelNumber &&
                    !wabaAccounts.some(
                      (a) =>
                        getChannelDisplayValue(a) === modalChannelNumber ||
                        a.displayPhone === modalChannelNumber ||
                        a.phoneNumberId === modalChannelNumber
                    ) && (
                      <option value={modalChannelNumber}>{modalChannelNumber}</option>
                    )}
                </select>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setModalActive((prev) => !prev)}
                  className={`w-10 h-5 rounded-full transition p-0.5 cursor-pointer ${
                    modalActive ? "bg-emerald-600" : "bg-slate-300"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      modalActive ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
                <span className="font-bold text-slate-700">Active</span>
              </div>
            </div>

            <div className="px-5 py-3 bg-[#f3f7f5] border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="submit"
                disabled={saving}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : flowModalEditingId
                  ? "Save Changes"
                  : "+ Add Flow"}
              </button>
              <button
                type="button"
                onClick={() => setFlowModalOpen(false)}
                className="border border-slate-200 hover:bg-white text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer bg-white"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {relaunchTargetFlow && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-600 text-2xl flex items-center justify-center mx-auto">
              !
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-950">
                Relaunch Chatbot Flow?
              </h3>
              <p className="text-xs text-slate-500">
                This will restart all active conversations for this flow.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmRelaunch}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
              >
                Yes, relaunch it!
              </button>
              <button
                type="button"
                onClick={() => setRelaunchTargetFlow(null)}
                className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTargetFlow && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-600 text-2xl flex items-center justify-center mx-auto">
              !
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-950">Are you sure?</h3>
              <p className="text-xs text-slate-500">
                Do you want to delete this chatbot flow and all its nodes?
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmDeleteFlow}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
              >
                Yes, delete it!
              </button>
              <button
                type="button"
                onClick={() => setDeleteTargetFlow(null)}
                className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteNodeConfirm && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-600 text-2xl flex items-center justify-center mx-auto">
              !
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-950">Are you sure?</h3>
              <p className="text-xs text-slate-500">
                You want to delete this node ({deleteNodeConfirm.title})?
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDeleteNode(deleteNodeConfirm.nodeKey, true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                Reconnect to Parent
              </button>
              <button
                type="button"
                onClick={() => handleDeleteNode(deleteNodeConfirm.nodeKey, false)}
                className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                Delete Only
              </button>
              <button
                type="button"
                onClick={() => setDeleteNodeConfirm(null)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-900 font-extrabold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}