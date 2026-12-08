"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";

type BuilderMode = "BASIC" | "ADVANCE";
type WorkspaceView = "DESIGN" | "TEST";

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

interface BuilderNodeItem {
  id?: string;
  nodeKey: string;
  title: string;
  messageType: NodeModuleType | string;
  bodyText: string;
  headerText?: string;
  footerText?: string;
  mediaUrl?: string;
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

const MODULE_CATALOG: {
  type: NodeModuleType;
  label: string;
  category: string;
  icon: string;
  desc: string;
}[] = [
  {
    type: "SEND_MESSAGE",
    label: "Send a Message",
    category: "Messages & Media",
    icon: "💬",
    desc: "Text, Image, Video, Document ya Audio with {{variables}}",
  },
  {
    type: "WHATSAPP_TEMPLATE",
    label: "WhatsApp Template",
    category: "Messages & Media",
    icon: "📄",
    desc: "Approved Meta template with variable mapping",
  },
  {
    type: "SEND_CAROUSEL",
    label: "Send Carousel Message",
    category: "Messages & Media",
    icon: "🎠",
    desc: "Multiple product/offer cards with buttons",
  },
  {
    type: "CATALOG_MESSAGE",
    label: "Catalog Message",
    category: "Messages & Media",
    icon: "🛍️",
    desc: "Single or Multi-Product catalog message",
  },
  {
    type: "ASK_QUESTION",
    label: "Ask a Question Message",
    category: "Collect Input",
    icon: "❓",
    desc: "Text/Email/Phone/Number/Date validation & variable save",
  },
  {
    type: "LOCATION_REQUEST",
    label: "Location Request",
    category: "Collect Input",
    icon: "📍",
    desc: "Customer se live location (lat/lng/address) mangwayein",
  },
  {
    type: "QUESTION_BUTTON",
    label: "Question Button Message",
    category: "Interactive Menus",
    icon: "🔘",
    desc: "Up to 3 quick reply buttons with separate next steps",
  },
  {
    type: "MULTI_LIST",
    label: "Multi List",
    category: "Interactive Menus",
    icon: "📋",
    desc: "Interactive list menu (up to 10 rows) with routing",
  },
  {
    type: "DYNAMIC_LIST",
    label: "Dynamic List",
    category: "Interactive Menus",
    icon: "⚡",
    desc: "API JSON array se list options auto-generate karein",
  },
  {
    type: "SEND_FLOW_MESSAGE",
    label: "Send Flow Message",
    category: "Interactive Menus",
    icon: "📲",
    desc: "Native WhatsApp Flow form open karein & fields capture karein",
  },
  {
    type: "ACTION_BUTTON",
    label: "Action Button",
    category: "Logic & Routing",
    icon: "🔀",
    desc: "Set variable ya Condition (If / Else) routing",
  },
  {
    type: "WEBHOOK_CONFIG",
    label: "Webhook Config",
    category: "API & Integrations",
    icon: "🔗",
    desc: "External REST API (GET/POST) call & JSON response save",
  },
  {
    type: "GOOGLE_SHEET_REPORT",
    label: "Google Sheet Report",
    category: "API & Integrations",
    icon: "📊",
    desc: "Leads & flow data ko Google Sheet webhook mein bhejein",
  },
  {
    type: "GOOGLE_CALENDAR_BOOKING",
    label: "Google Calendar Booking",
    category: "API & Integrations",
    icon: "📅",
    desc: "Appointment / slot booking integration",
  },
  {
    type: "AGENT_NOTIFICATION",
    label: "Agent Notification",
    category: "Handover & Timing",
    icon: "🎧",
    desc: "Live agent handover + bot pause for this chat",
  },
  {
    type: "DELAY",
    label: "Delay",
    category: "Handover & Timing",
    icon: "⏱️",
    desc: "Agle step se pehle wait / delay set karein",
  },
];

function parseJsonObject<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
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
              title: "Main Menu",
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
      : {};

  const defaultAction =
    type === "ASK_QUESTION"
      ? {
          validationType: "ANY",
          saveAsVariable: "user_answer",
          retryMessage: "Please enter a valid response.",
        }
      : type === "WEBHOOK_CONFIG"
      ? {
          method: "POST",
          url: "https://api.example.com/webhook",
          headersJson: JSON.stringify({ "Content-Type": "application/json" }),
          bodyJson: JSON.stringify({ phone: "{{phone}}", name: "{{name}}" }),
          responseVariable: "api_response",
          extractPath: "",
          extractAs: "",
          successNodeKey: "",
          failedNodeKey: "",
        }
      : type === "ACTION_BUTTON"
      ? {
          actionMode: "SET_VARIABLE",
          variableName: "lead_status",
          variableValue: "Interested",
          leftOperand: "{{city}}",
          operator: "EQUALS",
          rightOperand: "Lucknow",
          trueNodeKey: "",
          falseNodeKey: "",
        }
      : type === "DELAY"
      ? { seconds: 2 }
      : type === "GOOGLE_SHEET_REPORT"
      ? { webhookUrl: "" }
      : type === "AGENT_NOTIFICATION"
      ? { agentName: "Support Team" }
      : {};

  return {
    nodeKey,
    title: mod?.label || `Step ${index + 1}`,
    messageType: type,
    bodyText:
      type === "SEND_MESSAGE"
        ? "Hello {{name}}! Welcome to our service."
        : type === "ASK_QUESTION"
        ? "Please share your name or details:"
        : type === "QUESTION_BUTTON"
        ? "Please choose an option below:"
        : "",
    headerText: "",
    footerText: "",
    mediaUrl: "",
    mediaType: "image",
    mediaName: "",
    optionsJson: JSON.stringify(defaultOptions),
    actionJson: JSON.stringify(defaultAction),
    flowId: "",
    nextNodeKey: null,
    posX: 340,
    posY: 160 + index * 150,
    parentKey: prevKey || "trigger",
    sortOrder: index,
  };
}

export default function ChatbotBuilderPage() {
  const [flows, setFlows] = useState<ChatbotFlowItem[]>([]);
  const [wabaAccounts, setWabaAccounts] = useState<WabaOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creatingFlow, setCreatingFlow] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [builderMode, setBuilderMode] = useState<BuilderMode>("ADVANCE");
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>("DESIGN");
  const [editingBotName, setEditingBotName] = useState<boolean>(false);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [showAddMenu, setShowAddMenu] = useState<boolean>(false);

  // Active Flow State
  const [activeFlowId, setActiveFlowId] = useState<string>("");
  const [flowName, setFlowName] = useState<string>("New Dynamic Chatbot Flow");
  const [selectedWabaId, setSelectedWabaId] = useState<string>("");
  const [selectedPhoneNumberId, setSelectedPhoneNumberId] =
    useState<string>("");
  const [selectedChannelNumber, setSelectedChannelNumber] =
    useState<string>("");
  const [triggerType, setTriggerType] = useState<string>("KEYWORD");
  const [keywords, setKeywords] = useState<string>("hi, hello, start");
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isPublished, setIsPublished] = useState<boolean>(false);
  const [defaultTimeoutMins, setDefaultTimeoutMins] = useState<number>(30);
  const [testPhoneNumber, setTestPhoneNumber] = useState<string>("");
  const [nodes, setNodes] = useState<BuilderNodeItem[]>(() => [
    createDefaultNode("SEND_MESSAGE", 0, "trigger"),
  ]);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string>("");

  // Media Upload State
  const [uploadingMedia, setUploadingMedia] = useState<boolean>(false);

  // Live Test & Logs State
  const [testInputText, setTestInputText] = useState<string>("hi");
  const [testCustomerName, setTestCustomerName] = useState<string>("Rahul");
  const [testingNow, setTestingNow] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [executionLogs, setExecutionLogs] = useState<any[]>([]);

  const didInitialLoad = useRef(false);

  const fetchLogs = useCallback(async (flowId: string) => {
    if (!flowId) return;
    try {
      const res = await fetch(
        `/api/automation/chatbot-flows/test?flowId=${encodeURIComponent(
          flowId
        )}`,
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

  const applyFlowToEditor = useCallback(
    (flow: ChatbotFlowItem) => {
      setActiveFlowId(flow.id);
      setFlowName(flow.name);
      setEditingBotName(false);
      setBuilderMode(
        String(flow.builderTier || "").toUpperCase() === "BASIC"
          ? "BASIC"
          : "ADVANCE"
      );
      setSelectedWabaId(flow.wabaAccountId || "");
      setSelectedPhoneNumberId(flow.phoneNumberId || "");
      setSelectedChannelNumber(flow.channelNumber || "");
      setTriggerType(flow.triggerType || "KEYWORD");
      setKeywords(flow.keywords || "");
      setIsActive(Boolean(flow.isActive));
      setIsPublished(Boolean(flow.isPublished));
      setDefaultTimeoutMins(Number(flow.defaultTimeoutMins || 30));
      setTestPhoneNumber(flow.testPhoneNumber || "");

      const loadedNodes =
        Array.isArray(flow.nodes) && flow.nodes.length > 0
          ? flow.nodes.map((n, idx) => ({
              ...n,
              posX: Number(n.posX ?? 340),
              posY: Number(n.posY ?? 160 + idx * 150),
              sortOrder: Number(n.sortOrder ?? idx),
            }))
          : [createDefaultNode("SEND_MESSAGE", 0, "trigger")];

      setNodes(loadedNodes);
      setSelectedNodeKey(loadedNodes[0]?.nodeKey || "");
      setTestResult(null);
      fetchLogs(flow.id);
    },
    [fetchLogs]
  );

  const loadFlowsAndChannels = useCallback(
    async (preferredId?: string) => {
      setLoading(true);
      try {
        const res = await fetch("/api/automation/chatbot-flows", {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();
        if (data?.success) {
          const list: ChatbotFlowItem[] = Array.isArray(data.flows)
            ? data.flows
            : [];
          const channels: WabaOption[] = Array.isArray(data.wabaAccounts)
            ? data.wabaAccounts
            : [];
          setFlows(list);
          setWabaAccounts(channels);

          if (channels.length > 0) {
            setSelectedWabaId((prev) => prev || channels[0].wabaId);
            setSelectedPhoneNumberId((prev) => prev || channels[0].phoneNumberId);
            setSelectedChannelNumber((prev) => prev || channels[0].displayPhone);
          }

          const target = preferredId
            ? list.find((f) => f.id === preferredId)
            : list[0];

          if (target) {
            applyFlowToEditor(target);
          }
        }
      } catch (err) {
        console.error("Load flows error:", err);
      } finally {
        setLoading(false);
      }
    },
    [applyFlowToEditor]
  );

  useEffect(() => {
    if (didInitialLoad.current) return;
    didInitialLoad.current = true;
    loadFlowsAndChannels();
  }, [loadFlowsAndChannels]);

  useEffect(() => {
    if (!selectedNodeKey && nodes.length > 0) {
      setSelectedNodeKey(nodes[0].nodeKey);
    }
  }, [nodes, selectedNodeKey]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.nodeKey === selectedNodeKey) || null,
    [nodes, selectedNodeKey]
  );

  const updateNodeByKey = (
    nodeKey: string,
    patch: Partial<BuilderNodeItem>
  ) => {
    setNodes((prev) =>
      prev.map((n) => (n.nodeKey === nodeKey ? { ...n, ...patch } : n))
    );
  };

  const handleAddNode = (type: NodeModuleType) => {
    const lastNode = nodes[nodes.length - 1];
    const newNode = createDefaultNode(
      type,
      nodes.length,
      lastNode?.nodeKey || "trigger"
    );

    setNodes((prev) => {
      const updated = prev.map((n, idx) =>
        idx === prev.length - 1 && !n.nextNodeKey
          ? { ...n, nextNodeKey: newNode.nodeKey }
          : n
      );
      return [...updated, newNode];
    });
    setSelectedNodeKey(newNode.nodeKey);
    setShowAddMenu(false);
  };

  const handleDeleteNode = (nodeKey: string) => {
    setNodes((prev) => {
      const filtered = prev
        .filter((n) => n.nodeKey !== nodeKey)
        .map((n, idx) => ({
          ...n,
          nextNodeKey: n.nextNodeKey === nodeKey ? null : n.nextNodeKey,
          sortOrder: idx,
        }));
      if (selectedNodeKey === nodeKey) {
        setSelectedNodeKey(filtered[0]?.nodeKey || "");
      }
      return filtered;
    });
  };

  const persistFlowState = async (options: {
    overrideId?: string;
    overrideName?: string;
    overrideNodes?: BuilderNodeItem[];
    nextActive?: boolean;
    nextPublished?: boolean;
    actionLabel: string;
  }) => {
    const targetName = (options.overrideName ?? flowName).trim();
    if (!targetName) {
      setStatusBanner({ type: "error", text: "Please enter a Bot / Flow Name." });
      return null;
    }

    setSaving(true);
    setStatusBanner(null);

    const targetId =
      options.overrideId !== undefined ? options.overrideId : activeFlowId;
    const targetNodes = options.overrideNodes ?? nodes;
    const resolvedActive =
      options.nextActive !== undefined ? options.nextActive : isActive;
    const resolvedPublished = resolvedActive
      ? options.nextPublished !== undefined
        ? options.nextPublished
        : isPublished
      : false;

    try {
      const res = await fetch("/api/automation/chatbot-flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: targetId || undefined,
          name: targetName,
          wabaAccountId: selectedWabaId || null,
          phoneNumberId: selectedPhoneNumberId || null,
          channelNumber: selectedChannelNumber || null,
          builderTier: builderMode,
          triggerType,
          keywords: keywords.trim(),
          isActive: resolvedActive,
          isPublished: resolvedPublished,
          defaultTimeoutMins,
          testPhoneNumber: testPhoneNumber.trim(),
          nodes: targetNodes.map((n, idx) => ({
            ...n,
            sortOrder: idx,
          })),
        }),
      });

      const data = await res.json();
      if (res.ok && data?.success && data?.flow) {
        const saved: ChatbotFlowItem = data.flow;
        setFlows((prev) => {
          const withoutCurrent = prev.filter((f) => f.id !== saved.id);
          return [saved, ...withoutCurrent];
        });
        applyFlowToEditor(saved);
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

  const handleAddChatbotFlow = async () => {
    if (creatingFlow) return;
    setCreatingFlow(true);
    setStatusBanner(null);
    const freshNode = createDefaultNode("SEND_MESSAGE", 0, "trigger");
    const newFlowName = `Chatbot Flow ${flows.length + 1}`;

    try {
      const res = await fetch("/api/automation/chatbot-flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: newFlowName,
          wabaAccountId: selectedWabaId || null,
          phoneNumberId: selectedPhoneNumberId || null,
          channelNumber: selectedChannelNumber || null,
          builderTier: builderMode,
          triggerType: "KEYWORD",
          keywords: "hi, hello, start",
          isActive: true,
          isPublished: false,
          defaultTimeoutMins: 30,
          testPhoneNumber: testPhoneNumber.trim(),
          nodes: [freshNode],
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success && data?.flow) {
        const created: ChatbotFlowItem = data.flow;
        setFlows((prev) => [created, ...prev.filter((f) => f.id !== created.id)]);
        applyFlowToEditor(created);
        setEditingBotName(true);
        setWorkspaceView("DESIGN");
        setStatusBanner({
          type: "success",
          text: `New chatbot flow "${created.name}" created. Configure & save.`,
        });
      } else {
        setStatusBanner({
          type: "error",
          text: data?.error || "Failed to create new chatbot flow.",
        });
      }
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        text: err?.message || "Network error creating chatbot flow.",
      });
    } finally {
      setCreatingFlow(false);
    }
  };

  const handleToggleActiveStatus = async () => {
    const nextState = !isActive;
    setIsActive(nextState);
    if (!nextState) {
      setIsPublished(false);
    }

    if (activeFlowId) {
      await persistFlowState({
        nextActive: nextState,
        nextPublished: nextState ? isPublished : false,
        actionLabel: nextState ? "Bot activated" : "Bot set to Inactive",
      });
    } else {
      setStatusBanner({
        type: "success",
        text: nextState
          ? "Bot marked Active. Click 'Set Live' or 'Publish' to save."
          : "Bot marked Inactive.",
      });
    }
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
      formData.append("scope", "flow_media");

      const res = await fetch("/api/admin/branding/upload?scope=flow_media", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();

      const detectedType = file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("image/")
        ? "image"
        : "document";

      if (res.ok && data?.success && data?.url) {
        updateNodeByKey(nodeKey, {
          mediaUrl: data.url,
          mediaType: detectedType,
          mediaName: file.name,
        });
        setStatusBanner({
          type: "success",
          text: `Media uploaded: ${file.name}`,
        });
      } else {
        setStatusBanner({
          type: "error",
          text:
            data?.error ||
            "Media upload failed. You can paste a direct HTTPS URL.",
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

  const handleDeleteFlow = async () => {
    if (!activeFlowId) {
      await handleAddChatbotFlow();
      return;
    }

    const confirmed =
      typeof window === "undefined"
        ? true
        : window.confirm(
            `Delete chatbot flow "${flowName}"? This action cannot be undone.`
          );
    if (!confirmed) return;

    setDeleting(true);
    setStatusBanner(null);
    try {
      const res = await fetch(
        `/api/automation/chatbot-flows?id=${encodeURIComponent(activeFlowId)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      const data = await res.json();
      if (res.ok && data?.success) {
        const remaining = flows.filter((f) => f.id !== activeFlowId);
        setFlows(remaining);
        if (remaining.length > 0) {
          applyFlowToEditor(remaining[0]);
        } else {
          setActiveFlowId("");
          setFlowName("New Dynamic Chatbot Flow");
          setNodes([createDefaultNode("SEND_MESSAGE", 0, "trigger")]);
        }
        setStatusBanner({
          type: "success",
          text: "Chatbot flow deleted successfully.",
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
      setDeleting(false);
    }
  };

  const handleRunLiveTest = async () => {
    const cleanPhone = String(testPhoneNumber || "").replace(/\D/g, "");
    if (!cleanPhone) {
      setStatusBanner({
        type: "error",
        text: "Please enter a Test WhatsApp Number (e.g. 919876543210).",
      });
      return;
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
        if (saved?.id) {
          targetFlowId = saved.id;
        }
      }

      if (!targetFlowId) {
        setStatusBanner({
          type: "error",
          text: "Save flow before running live test.",
        });
        return;
      }

      const res = await fetch("/api/automation/chatbot-flows/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          flowId: targetFlowId,
          phoneNumberId: selectedPhoneNumberId || "test_phone_number_id",
          customerPhone: cleanPhone,
          customerName: testCustomerName || "Live Tester",
          text: testInputText,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setTestResult(data.result);
        setExecutionLogs(Array.isArray(data.logs) ? data.logs : []);
        setStatusBanner({
          type: "success",
          text: `Live test executed on ${cleanPhone} (Status: ${
            data.result?.status || "DONE"
          })`,
        });
      } else {
        setStatusBanner({
          type: "error",
          text: data?.error || "Live test failed.",
        });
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
      }>(selectedNode?.optionsJson, {}),
    [selectedNode]
  );

  const selectedAction = useMemo(
    () =>
      parseJsonObject<Record<string, any>>(selectedNode?.actionJson, {}),
    [selectedNode]
  );

  const updateSelectedOptions = (patch: Record<string, any>) => {
    if (!selectedNode) return;
    updateNodeByKey(selectedNode.nodeKey, {
      optionsJson: JSON.stringify({ ...selectedOptions, ...patch }),
    });
  };

  const updateSelectedAction = (patch: Record<string, any>) => {
    if (!selectedNode) return;
    updateNodeByKey(selectedNode.nodeKey, {
      actionJson: JSON.stringify({ ...selectedAction, ...patch }),
    });
  };

  const statusBadgeText =
    isActive && isPublished
      ? "PUBLISHED LIVE"
      : isActive
      ? "LIVE STAGE (READY TO PUBLISH)"
      : "INACTIVE / DRAFT";

  return (
    <div className="w-full max-w-none min-w-0 space-y-4 text-xs font-sans">
      <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              disabled={creatingFlow}
              onClick={handleAddChatbotFlow}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
            >
              {creatingFlow ? "Creating..." : "+ Add a Chatbot Flow"}
            </button>

            <select
              value={activeFlowId}
              onChange={(e) => {
                const found = flows.find((f) => f.id === e.target.value);
                if (found) applyFlowToEditor(found);
              }}
              className="border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 font-semibold text-slate-800"
            >
              <option value="">-- Select Saved Flow --</option>
              {flows.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.nodes?.length || 0} steps)
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={saving}
              onClick={handleToggleActiveStatus}
              className={`font-bold px-3 py-2 rounded-xl border cursor-pointer transition disabled:opacity-50 ${
                isActive
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                  : "bg-slate-100 text-slate-700 border-slate-300"
              }`}
            >
              {isActive ? "● Active" : "○ Inactive"}
            </button>

            <span
              className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                isActive && isPublished
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : isActive
                  ? "bg-sky-50 text-sky-700 border-sky-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {statusBadgeText}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setWorkspaceView("DESIGN")}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition ${
                  workspaceView === "DESIGN"
                    ? "bg-white text-emerald-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Design Flow
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceView("TEST")}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition ${
                  workspaceView === "TEST"
                    ? "bg-white text-emerald-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Live Tester
              </button>
            </div>

            <Link
              href="/dashboard/automation"
              className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-3 py-2 rounded-xl bg-white"
            >
              ⬅ Back
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-500">Bot Name:</span>
            {editingBotName ? (
              <>
                <input
                  type="text"
                  value={flowName}
                  onChange={(e) => setFlowName(e.target.value)}
                  placeholder="Enter Bot Name"
                  className="text-sm font-bold text-slate-900 bg-white border border-emerald-500 rounded-xl px-3 py-1.5 focus:outline-none min-w-[220px]"
                />
                <button
                  type="button"
                  onClick={() => setEditingBotName(false)}
                  className="bg-slate-900 text-white font-bold px-3 py-1.5 rounded-xl cursor-pointer"
                >
                  Done
                </button>
              </>
            ) : (
              <>
                <span className="text-sm font-bold text-slate-900 px-2 py-1">
                  {flowName || "Untitled Flow"}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingBotName(true)}
                  className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-2.5 py-1 rounded-lg cursor-pointer bg-white"
                >
                  ✎ Edit Name
                </button>
              </>
            )}

            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 ml-1">
              <button
                type="button"
                onClick={() => setBuilderMode("BASIC")}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition ${
                  builderMode === "BASIC"
                    ? "bg-white text-emerald-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Basic Form
              </button>
              <button
                type="button"
                onClick={() => setBuilderMode("ADVANCE")}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition ${
                  builderMode === "ADVANCE"
                    ? "bg-white text-emerald-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Advance Flow
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                persistFlowState({
                  nextActive: true,
                  actionLabel: "Bot set to Live",
                })
              }
              className="border border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-bold px-3.5 py-2 rounded-xl cursor-pointer bg-white disabled:opacity-50"
            >
              {saving ? "Saving..." : "Set Live"}
            </button>

            <button
              type="button"
              disabled={saving || !isActive}
              onClick={() =>
                persistFlowState({
                  nextActive: true,
                  nextPublished: true,
                  actionLabel: "Flow published",
                })
              }
              title={
                !isActive
                  ? "Activate or click Set Live first before publishing"
                  : "Publish this chatbot flow"
              }
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Publish
            </button>

            <button
              type="button"
              disabled={saving || !activeFlowId}
              onClick={() =>
                persistFlowState({
                  nextActive: true,
                  nextPublished: true,
                  actionLabel: "Flow relaunched",
                })
              }
              className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ↻ Relaunch
            </button>

            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteFlow}
              className="border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold px-3.5 py-2 rounded-xl cursor-pointer bg-white disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "🗑 Delete"}
            </button>
          </div>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`w-full rounded-xl px-4 py-3 font-semibold border flex items-center justify-between ${
            statusBanner.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-xs font-bold cursor-pointer ml-4"
          >
            ✕
          </button>
        </div>
      )}

      <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="space-y-1">
          <label className="block font-semibold text-slate-700">
            WhatsApp Channel (WABA)
          </label>
          <select
            value={selectedPhoneNumberId}
            onChange={(e) => {
              const pid = e.target.value;
              const acc = wabaAccounts.find((a) => a.phoneNumberId === pid);
              setSelectedPhoneNumberId(pid);
              setSelectedWabaId(acc?.wabaId || "");
              setSelectedChannelNumber(acc?.displayPhone || "");
            }}
            className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 font-semibold text-slate-800"
          >
            <option value="">All Connected Channels</option>
            {wabaAccounts.map((acc) => (
              <option key={acc.id} value={acc.phoneNumberId}>
                {acc.displayPhone} ({acc.displayName || acc.wabaId})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block font-semibold text-slate-700">
            Trigger Condition
          </label>
          <select
            value={triggerType}
            onChange={(e) => setTriggerType(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 font-semibold text-slate-800"
          >
            <option value="KEYWORD">Exact Keyword Match</option>
            <option value="CONTAINS">Message Contains Keyword</option>
            <option value="REGEX">Regex Pattern</option>
            <option value="FIRST_MESSAGE">First Time User Message</option>
            <option value="ANY_MESSAGE">Any Incoming Message</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block font-semibold text-slate-700">
            Trigger Keywords (comma separated)
          </label>
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="hi, hello, price, info or *"
            className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 focus:bg-white"
          />
        </div>

        <div className="space-y-1">
          <label className="block font-semibold text-slate-700">
            Session Timeout (Minutes)
          </label>
          <input
            type="number"
            min="1"
            max="1440"
            value={defaultTimeoutMins}
            onChange={(e) => setDefaultTimeoutMins(Number(e.target.value) || 30)}
            className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 font-mono"
          />
        </div>
      </div>

      {loading ? (
        <div className="w-full bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-slate-500">
          Loading chatbot builder...
        </div>
      ) : (
        <div className="grid w-full grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-bold text-sm text-slate-900">
                  {builderMode === "ADVANCE"
                    ? "Visual Flow Canvas"
                    : "Step-by-Step Flow Form"}
                </h2>
                <p className="text-[11px] text-slate-500">
                  Click any step to configure messages, media, buttons, APIs, or
                  conditions. Use{" "}
                  <code className="bg-slate-100 px-1 rounded">
                    {"{{variable}}"}
                  </code>{" "}
                  for dynamic values.
                </p>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAddMenu((prev) => !prev)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  + Add Module
                </button>

                {showAddMenu && (
                  <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-xl z-30 p-2 space-y-1">
                    {MODULE_CATALOG.map((mod) => (
                      <button
                        key={mod.type}
                        type="button"
                        onClick={() => handleAddNode(mod.type)}
                        className="w-full text-left p-2.5 rounded-xl hover:bg-emerald-50 transition flex items-start gap-2.5 cursor-pointer"
                      >
                        <span className="text-base leading-none mt-0.5">
                          {mod.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-slate-900 text-xs">
                            {mod.label}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {mod.desc}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {builderMode === "ADVANCE" ? (
              <div
                className="w-full min-h-[460px] rounded-xl border border-dashed border-slate-300 p-4 overflow-auto relative"
                style={{
                  backgroundImage:
                    "radial-gradient(#cbd5e1 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              >
                <div
                  className="space-y-3 origin-top-left transition-transform"
                  style={{ transform: `scale(${zoomPercent / 100})` }}
                >
                  <div className="w-full max-w-md mx-auto bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-3.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-900 text-xs">
                        ⚡ Start Trigger ({triggerType})
                      </span>
                      <span className="text-[10px] font-mono bg-white px-2 py-0.5 rounded-full text-emerald-700 border border-emerald-200">
                        {keywords || "All / Event"}
                      </span>
                    </div>
                  </div>

                  {nodes.map((node, index) => {
                    const isSelected = node.nodeKey === selectedNodeKey;
                    const modMeta = MODULE_CATALOG.find(
                      (m) => m.type === node.messageType
                    );

                    return (
                      <div key={node.nodeKey} className="space-y-2">
                        <div className="flex justify-center">
                          <div className="h-5 w-0.5 bg-slate-300" />
                        </div>
                        <div
                          onClick={() => setSelectedNodeKey(node.nodeKey)}
                          className={`w-full max-w-lg mx-auto rounded-2xl border p-4 cursor-pointer transition ${
                            isSelected
                              ? "bg-white border-emerald-600 ring-2 ring-emerald-500/20 shadow-sm"
                              : "bg-white border-slate-200 hover:border-slate-300 shadow-2xs"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base">
                                {modMeta?.icon || "🔹"}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 text-xs truncate">
                                  {index + 1}. {node.title}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400">
                                  {node.messageType} • key: {node.nodeKey}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {node.nextNodeKey && (
                                <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-mono">
                                  → {node.nextNodeKey.slice(-6)}
                                </span>
                              )}
                              {nodes.length > 1 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteNode(node.nodeKey);
                                  }}
                                  className="text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-lg font-bold text-[11px] cursor-pointer"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-600 mt-2 line-clamp-2 bg-slate-50 rounded-lg p-2 border border-slate-100">
                            {node.bodyText || "(No body text set yet)"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setZoomPercent((z) => Math.max(75, z - 10))}
                    className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg font-bold cursor-pointer"
                  >
                    −
                  </button>
                  <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg font-mono text-[11px]">
                    {zoomPercent}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomPercent((z) => Math.min(125, z + 10))}
                    className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {nodes.map((node, index) => (
                  <div
                    key={node.nodeKey}
                    onClick={() => setSelectedNodeKey(node.nodeKey)}
                    className={`p-4 rounded-xl border space-y-2.5 cursor-pointer ${
                      node.nodeKey === selectedNodeKey
                        ? "border-emerald-600 bg-emerald-50/20"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">
                        Step {index + 1}: {node.title} ({node.messageType})
                      </span>
                      {nodes.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteNode(node.nodeKey);
                          }}
                          className="text-rose-600 font-bold text-[11px] cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={node.bodyText}
                      onChange={(e) =>
                        updateNodeByKey(node.nodeKey, {
                          bodyText: e.target.value,
                        })
                      }
                      placeholder="Enter message or question text..."
                      className="w-full border border-slate-300 rounded-xl p-2 bg-white text-xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="xl:col-span-5 space-y-4 min-w-0">
            {workspaceView === "DESIGN" && selectedNode && (
              <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Node Settings
                    </span>
                    <h3 className="font-bold text-sm text-slate-900 mt-1">
                      {selectedNode.title}
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {selectedNode.nodeKey}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">
                      Step Title
                    </label>
                    <input
                      type="text"
                      value={selectedNode.title}
                      onChange={(e) =>
                        updateNodeByKey(selectedNode.nodeKey, {
                          title: e.target.value,
                        })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">
                      Module Type
                    </label>
                    <select
                      value={selectedNode.messageType}
                      onChange={(e) =>
                        updateNodeByKey(selectedNode.nodeKey, {
                          messageType: e.target.value,
                        })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 font-semibold"
                    >
                      {MODULE_CATALOG.map((m) => (
                        <option key={m.type} value={m.type}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Message / Prompt Body
                  </label>
                  <textarea
                    rows={3}
                    value={selectedNode.bodyText}
                    onChange={(e) =>
                      updateNodeByKey(selectedNode.nodeKey, {
                        bodyText: e.target.value,
                      })
                    }
                    placeholder="Type message text. Use {{name}}, {{phone}}, or any variable..."
                    className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white"
                  />
                </div>

                {selectedNode.messageType === "SEND_MESSAGE" && (
                  <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Media Type
                        </label>
                        <select
                          value={selectedNode.mediaType || "image"}
                          onChange={(e) =>
                            updateNodeByKey(selectedNode.nodeKey, {
                              mediaType: e.target.value,
                            })
                          }
                          className="w-full border border-slate-300 rounded-xl p-2 bg-white"
                        >
                          <option value="text">Text Only</option>
                          <option value="image">Image (JPG/PNG/WEBP)</option>
                          <option value="video">Video (MP4)</option>
                          <option value="document">Document (PDF/DOC)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Upload File
                        </label>
                        <input
                          type="file"
                          disabled={uploadingMedia}
                          onChange={(e) =>
                            handleMediaUpload(e, selectedNode.nodeKey)
                          }
                          className="w-full border border-slate-300 rounded-xl p-1.5 bg-white text-[11px]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">
                        Media URL (Image / Video / Document Link)
                      </label>
                      <input
                        type="text"
                        value={selectedNode.mediaUrl || ""}
                        onChange={(e) =>
                          updateNodeByKey(selectedNode.nodeKey, {
                            mediaUrl: e.target.value,
                          })
                        }
                        placeholder="https://..."
                        className="w-full border border-slate-300 rounded-xl p-2 bg-white font-mono"
                      />
                    </div>
                  </div>
                )}

                {selectedNode.messageType === "ASK_QUESTION" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">
                        Input Validation
                      </label>
                      <select
                        value={selectedAction.validationType || "ANY"}
                        onChange={(e) =>
                          updateSelectedAction({
                            validationType: e.target.value,
                          })
                        }
                        className="w-full border border-slate-300 rounded-xl p-2 bg-white"
                      >
                        <option value="ANY">Any Text</option>
                        <option value="EMAIL">Email Address</option>
                        <option value="PHONE">Phone Number</option>
                        <option value="NUMBER">Numeric Value</option>
                        <option value="DATE">Date</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block font-semibold text-slate-700">
                        Save Answer in Variable
                      </label>
                      <input
                        type="text"
                        value={selectedAction.saveAsVariable || "user_answer"}
                        onChange={(e) =>
                          updateSelectedAction({
                            saveAsVariable: e.target.value,
                          })
                        }
                        placeholder="e.g. customer_email"
                        className="w-full border border-slate-300 rounded-xl p-2 bg-white font-mono"
                      />
                    </div>
                  </div>
                )}

                {selectedNode.messageType === "QUESTION_BUTTON" && (
                  <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Reply Buttons (Max 3)
                      </span>
                      {(selectedOptions.buttons?.length || 0) < 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            const cur = selectedOptions.buttons || [];
                            updateSelectedOptions({
                              buttons: [
                                ...cur,
                                {
                                  id: `btn_${cur.length + 1}`,
                                  title: `Option ${cur.length + 1}`,
                                  nextNodeKey: "",
                                },
                              ],
                            });
                          }}
                          className="text-emerald-700 font-bold text-[11px] cursor-pointer"
                        >
                          + Add Button
                        </button>
                      )}
                    </div>

                    {(selectedOptions.buttons || []).map((btn, bIdx) => (
                      <div
                        key={btn.id || bIdx}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                      >
                        <input
                          type="text"
                          value={btn.title}
                          onChange={(e) => {
                            const nextBtns = [...(selectedOptions.buttons || [])];
                            nextBtns[bIdx] = {
                              ...nextBtns[bIdx],
                              title: e.target.value.slice(0, 20),
                            };
                            updateSelectedOptions({ buttons: nextBtns });
                          }}
                          placeholder="Button Label"
                          className="border border-slate-300 rounded-lg p-1.5 bg-white"
                        />
                        <select
                          value={btn.nextNodeKey || ""}
                          onChange={(e) => {
                            const nextBtns = [...(selectedOptions.buttons || [])];
                            nextBtns[bIdx] = {
                              ...nextBtns[bIdx],
                              nextNodeKey: e.target.value,
                            };
                            updateSelectedOptions({ buttons: nextBtns });
                          }}
                          className="border border-slate-300 rounded-lg p-1.5 bg-white"
                        >
                          <option value="">Default Next Step</option>
                          {nodes.map((targetN) => (
                            <option key={targetN.nodeKey} value={targetN.nodeKey}>
                              → {targetN.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                {selectedNode.messageType === "WEBHOOK_CONFIG" && (
                  <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={selectedAction.method || "POST"}
                        onChange={(e) =>
                          updateSelectedAction({ method: e.target.value })
                        }
                        className="border border-slate-300 rounded-lg p-2 bg-white font-bold"
                      >
                        <option value="GET">GET</option>
                        <option value="POST">POST</option>
                        <option value="PUT">PUT</option>
                      </select>
                      <input
                        type="text"
                        value={selectedAction.url || ""}
                        onChange={(e) =>
                          updateSelectedAction({ url: e.target.value })
                        }
                        placeholder="https://api.example.com/..."
                        className="col-span-2 border border-slate-300 rounded-lg p-2 bg-white font-mono"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={selectedAction.bodyJson || ""}
                      onChange={(e) =>
                        updateSelectedAction({ bodyJson: e.target.value })
                      }
                      placeholder='{"phone":"{{phone}}"}'
                      className="w-full border border-slate-300 rounded-lg p-2 bg-white font-mono"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={selectedAction.responseVariable || "api_response"}
                        onChange={(e) =>
                          updateSelectedAction({
                            responseVariable: e.target.value,
                          })
                        }
                        placeholder="Save JSON as var"
                        className="border border-slate-300 rounded-lg p-1.5 bg-white font-mono"
                      />
                      <input
                        type="text"
                        value={selectedAction.extractPath || ""}
                        onChange={(e) =>
                          updateSelectedAction({ extractPath: e.target.value })
                        }
                        placeholder="Extract path (e.g. data.status)"
                        className="border border-slate-300 rounded-lg p-1.5 bg-white font-mono"
                      />
                    </div>
                  </div>
                )}

                {selectedNode.messageType === "SEND_FLOW_MESSAGE" && (
                  <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <label className="block font-semibold text-slate-700">
                      Meta WhatsApp Flow ID
                    </label>
                    <input
                      type="text"
                      value={selectedNode.flowId || ""}
                      onChange={(e) =>
                        updateNodeByKey(selectedNode.nodeKey, {
                          flowId: e.target.value,
                        })
                      }
                      placeholder="Enter Meta Flow ID"
                      className="w-full border border-slate-300 rounded-xl p-2 bg-white font-mono"
                    />
                  </div>
                )}

                {selectedNode.messageType === "GOOGLE_SHEET_REPORT" && (
                  <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <label className="block font-semibold text-slate-700">
                      Google Apps Script / Sheet Webhook URL
                    </label>
                    <input
                      type="text"
                      value={selectedAction.webhookUrl || ""}
                      onChange={(e) =>
                        updateSelectedAction({ webhookUrl: e.target.value })
                      }
                      placeholder="https://script.google.com/macros/s/..."
                      className="w-full border border-slate-300 rounded-xl p-2 bg-white font-mono"
                    />
                  </div>
                )}

                {selectedNode.messageType === "DELAY" && (
                  <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <label className="block font-semibold text-slate-700">
                      Delay Duration (Seconds)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={selectedAction.seconds || 2}
                      onChange={(e) =>
                        updateSelectedAction({
                          seconds: Number(e.target.value) || 1,
                        })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2 bg-white font-mono"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Next Step After This Node
                  </label>
                  <select
                    value={selectedNode.nextNodeKey || ""}
                    onChange={(e) =>
                      updateNodeByKey(selectedNode.nodeKey, {
                        nextNodeKey: e.target.value || null,
                      })
                    }
                    className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 font-semibold"
                  >
                    <option value="">-- End Flow / Wait for Reply --</option>
                    {nodes
                      .filter((n) => n.nodeKey !== selectedNode.nodeKey)
                      .map((targetN) => (
                        <option key={targetN.nodeKey} value={targetN.nodeKey}>
                          → {targetN.title} ({targetN.messageType})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            )}

            <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-bold text-sm text-slate-900">
                  🧪 Live Flow Tester & Execution Logs
                </h3>
                {activeFlowId && (
                  <button
                    type="button"
                    onClick={() => fetchLogs(activeFlowId)}
                    className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Refresh Logs
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={testPhoneNumber}
                  onChange={(e) => setTestPhoneNumber(e.target.value)}
                  placeholder="Test WhatsApp No (919876543210)"
                  className="border border-slate-300 rounded-xl p-2 bg-slate-50 font-mono"
                />
                <input
                  type="text"
                  value={testCustomerName}
                  onChange={(e) => setTestCustomerName(e.target.value)}
                  placeholder="Test User Name"
                  className="border border-slate-300 rounded-xl p-2 bg-slate-50"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={testInputText}
                  onChange={(e) => setTestInputText(e.target.value)}
                  placeholder="Simulated incoming message (e.g. hi)"
                  className="flex-1 border border-slate-300 rounded-xl p-2 bg-slate-50"
                />
                <button
                  type="button"
                  disabled={testingNow}
                  onClick={handleRunLiveTest}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {testingNow ? "Testing..." : "▶ Run Test"}
                </button>
              </div>

              {testResult && (
                <div className="bg-slate-900 text-emerald-300 rounded-xl p-3 font-mono text-[10px] overflow-x-auto">
                  {JSON.stringify(testResult, null, 2)}
                </div>
              )}

              <div className="max-h-56 overflow-y-auto space-y-1.5 pt-1">
                {executionLogs.length === 0 ? (
                  <div className="text-[11px] text-slate-400 py-2">
                    No execution logs yet. Run a live test or send a WhatsApp
                    message to trigger the flow.
                  </div>
                ) : (
                  executionLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 text-[11px]">
                          [{log.nodeType || log.direction}] {log.summary}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          Phone: {log.customerPhone} • Node:{" "}
                          {log.nodeKey || "-"}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          log.status === "FAILED"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {log.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}