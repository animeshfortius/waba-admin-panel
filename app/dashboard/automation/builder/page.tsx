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
    desc: "Text/Email/Phone/Number/Date validation & variable save",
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
    category: "Logic & Routing",
    icon: "🔀",
    desc: "Set variable ya Condition (If / Else) routing",
  },
  {
    type: "WEBHOOK_CONFIG",
    label: "WEBHOOK CONFIG",
    category: "API & Integrations",
    icon: "🔗",
    desc: "External REST API (GET/POST) call & JSON response save",
  },
  {
    type: "MULTI_LIST",
    label: "MULTI LIST",
    category: "Interactive Menus",
    icon: "📋",
    desc: "Interactive list menu (up to 10 rows) with routing",
  },
  {
    type: "DYNAMIC_LIST",
    label: "DYNAMIC LIST",
    category: "Interactive Menus",
    icon: "⚡",
    desc: "API JSON array se list options auto-generate karein",
  },
  {
    type: "GOOGLE_SHEET_REPORT",
    label: "GOOGLE SHEET REPORT",
    category: "API & Integrations",
    icon: "📊",
    desc: "Leads & flow data ko Google Sheet webhook mein bhejein",
  },
  {
    type: "AGENT_NOTIFICATION",
    label: "AGENT NOTIFICATION",
    category: "Handover & Timing",
    icon: "🎧",
    desc: "Live agent handover + bot pause for this chat",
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
    desc: "Agle step se pehle wait / delay set karein",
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
    desc: "Appointment / slot booking integration",
  },
  {
    type: "CATALOG_MESSAGE",
    label: "CATALOG MESSAGE",
    category: "Messages & Media",
    icon: "🛍️",
    desc: "Single or Multi-Product catalog message",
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
    title: type === "SEND_MESSAGE" ? "Message" : mod?.label || `Step ${index + 1}`,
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
    posX: 460 + index * 260,
    posY: 160 + (index % 2) * 80,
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

  // View Screen: "LIST" (Chatbot Flows table/cards like video) vs "CANVAS" (Visual Flow Editor)
  const [screenView, setScreenView] = useState<"LIST" | "CANVAS">("LIST");

  // Search & Filter on Flows List
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");

  // Add / Edit Flow Modal
  const [flowModalOpen, setFlowModalOpen] = useState<boolean>(false);
  const [flowModalEditingId, setFlowModalEditingId] = useState<string | null>(null);
  const [modalBotName, setModalBotName] = useState<string>("");
  const [modalChannelNumber, setModalChannelNumber] = useState<string>("");
  const [modalWabaId, setModalWabaId] = useState<string>("");
  const [modalPhoneNumberId, setModalPhoneNumberId] = useState<string>("");
  const [modalActive, setModalActive] = useState<boolean>(true);

  // Relaunch & Delete Flow Modals
  const [relaunchTargetFlow, setRelaunchTargetFlow] = useState<ChatbotFlowItem | null>(null);
  const [deleteTargetFlow, setDeleteTargetFlow] = useState<ChatbotFlowItem | null>(null);

  // Canvas Drawers & Modals
  const [triggerDrawerOpen, setTriggerDrawerOpen] = useState<boolean>(false);
  const [newKeywordDraft, setNewKeywordDraft] = useState<string>("");
  const [nodeMenuAnchorKey, setNodeMenuAnchorKey] = useState<string | null>(null);
  const [editNodeDrawerKey, setEditNodeDrawerKey] = useState<string | null>(null);
  const [deleteNodeConfirm, setDeleteNodeConfirm] = useState<{
    nodeKey: string;
    title: string;
  } | null>(null);
  const [testDrawerOpen, setTestDrawerOpen] = useState<boolean>(false);
  const [zoomPercent, setZoomPercent] = useState<number>(100);

  // Active Flow State
  const [activeFlowId, setActiveFlowId] = useState<string>("");
  const [flowName, setFlowName] = useState<string>("Test Chat Boat");
  const [selectedWabaId, setSelectedWabaId] = useState<string>("");
  const [selectedPhoneNumberId, setSelectedPhoneNumberId] = useState<string>("");
  const [selectedChannelNumber, setSelectedChannelNumber] = useState<string>("");
  const [triggerType, setTriggerType] = useState<string>("CONTAINS");
  const [keywords, setKeywords] = useState<string>("");
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isPublished, setIsPublished] = useState<boolean>(false);
  const [defaultTimeoutMins, setDefaultTimeoutMins] = useState<number>(30);
  const [testPhoneNumber, setTestPhoneNumber] = useState<string>("");
  const [nodes, setNodes] = useState<BuilderNodeItem[]>([]);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string>("");

  // Media Upload State
  const [uploadingMedia, setUploadingMedia] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live Test & Logs State
  const [testInputText, setTestInputText] = useState<string>("hi");
  const [testCustomerName, setTestCustomerName] = useState<string>("Customer");
  const [testingNow, setTestingNow] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [executionLogs, setExecutionLogs] = useState<any[]>([]);

  const didInitialLoad = useRef(false);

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

  const hydrateFlowNodes = useCallback((rawNodes: any[]): BuilderNodeItem[] => {
    if (!Array.isArray(rawNodes)) return [];
    return rawNodes.map((n, idx) => {
      const actionObj = parseJsonObject<Record<string, any>>(n.actionJson, {});
      const optsObj = parseJsonObject<Record<string, any>>(n.optionsJson, {});
      return {
        ...n,
        mediaId: n.mediaId || actionObj.mediaId || optsObj.mediaId || "",
        posX: Number(n.posX ?? 460 + idx * 260),
        posY: Number(n.posY ?? 160 + (idx % 2) * 80),
        sortOrder: Number(n.sortOrder ?? idx),
      };
    });
  }, []);

  const applyFlowToEditor = useCallback(
    (flow: ChatbotFlowItem, openCanvas = false) => {
      setActiveFlowId(flow.id);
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

      const loadedNodes = hydrateFlowNodes(flow.nodes || []);
      setNodes(loadedNodes);
      setSelectedNodeKey(loadedNodes[0]?.nodeKey || "");
      setEditNodeDrawerKey(null);
      setTriggerDrawerOpen(false);
      setNodeMenuAnchorKey(null);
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
          setSelectedWabaId((prev) => prev || channels[0].wabaId);
          setSelectedPhoneNumberId((prev) => prev || channels[0].phoneNumberId);
          setSelectedChannelNumber((prev) => prev || channels[0].displayPhone);
        }
      }
    } catch (err) {
      console.error("Load flows error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (didInitialLoad.current) return;
    didInitialLoad.current = true;
    loadFlowsAndChannels();
  }, [loadFlowsAndChannels]);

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

  const selectedNode = useMemo(
    () => nodes.find((n) => n.nodeKey === editNodeDrawerKey || n.nodeKey === selectedNodeKey) || null,
    [nodes, editNodeDrawerKey, selectedNodeKey]
  );

  const activeEditNode = useMemo(
    () => nodes.find((n) => n.nodeKey === editNodeDrawerKey) || null,
    [nodes, editNodeDrawerKey]
  );

  const updateNodeByKey = (nodeKey: string, patch: Partial<BuilderNodeItem>) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.nodeKey !== nodeKey) return n;
        const merged = { ...n, ...patch };
        if (patch.mediaId !== undefined) {
          const curAction = parseJsonObject<Record<string, any>>(merged.actionJson, {});
          merged.actionJson = JSON.stringify({
            ...curAction,
            mediaId: patch.mediaId,
          });
        }
        return merged;
      })
    );
  };

  const handleAddNodeAfter = (type: NodeModuleType, parentKey: string | null) => {
    const parentNode = nodes.find((n) => n.nodeKey === parentKey);
    const parentIndex = parentNode ? nodes.findIndex((n) => n.nodeKey === parentKey) : nodes.length - 1;
    const newNode = createDefaultNode(type, nodes.length, parentKey || "trigger");

    if (parentNode) {
      newNode.posX = (parentNode.posX || 460) + 270;
      newNode.posY = (parentNode.posY || 160) + (nodes.length % 2 === 0 ? 0 : 70);
    }

    setNodes((prev) => {
      const updated = prev.map((n, idx) => {
        if (parentKey && n.nodeKey === parentKey && !n.nextNodeKey) {
          return { ...n, nextNodeKey: newNode.nodeKey };
        }
        if (!parentKey && idx === prev.length - 1 && !n.nextNodeKey) {
          return { ...n, nextNodeKey: newNode.nodeKey };
        }
        return n;
      });
      const insertAt = parentIndex >= 0 ? parentIndex + 1 : updated.length;
      const nextList = [...updated];
      nextList.splice(insertAt, 0, newNode);
      return nextList.map((n, idx) => ({ ...n, sortOrder: idx }));
    });

    setSelectedNodeKey(newNode.nodeKey);
    setEditNodeDrawerKey(newNode.nodeKey);
    setNodeMenuAnchorKey(null);
  };

  const handleDeleteNode = (nodeKey: string, reconnectToParent: boolean) => {
    setNodes((prev) => {
      const targetNode = prev.find((n) => n.nodeKey === nodeKey);
      const childNext = targetNode?.nextNodeKey || null;

      const filtered = prev
        .filter((n) => n.nodeKey !== nodeKey)
        .map((n, idx) => {
          let nextKey = n.nextNodeKey;
          if (n.nextNodeKey === nodeKey) {
            nextKey = reconnectToParent ? childNext : null;
          }
          return {
            ...n,
            nextNodeKey: nextKey,
            sortOrder: idx,
          };
        });

      if (editNodeDrawerKey === nodeKey) setEditNodeDrawerKey(null);
      if (selectedNodeKey === nodeKey) setSelectedNodeKey(filtered[0]?.nodeKey || "");
      return filtered;
    });
    setDeleteNodeConfirm(null);
  };

  const persistFlowState = async (options: {
    overrideId?: string;
    overrideName?: string;
    overrideChannelNumber?: string;
    overrideWabaAccountId?: string | null;
    overridePhoneNumberId?: string | null;
    overrideNodes?: BuilderNodeItem[];
    nextActive?: boolean;
    nextPublished?: boolean;
    actionLabel: string;
  }) => {
    const targetName = (options.overrideName ?? flowName).trim();
    if (!targetName) {
      setStatusBanner({ type: "error", text: "Bot Name is required." });
      return null;
    }

    setSaving(true);
    setStatusBanner(null);

    const targetId = options.overrideId !== undefined ? options.overrideId : activeFlowId;
    const targetNodes = options.overrideNodes ?? nodes;
    const resolvedActive = options.nextActive !== undefined ? options.nextActive : isActive;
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
          keywords: keywords.trim(),
          isActive: resolvedActive,
          isPublished: resolvedPublished,
          defaultTimeoutMins,
          testPhoneNumber: testPhoneNumber.trim(),
          nodes: targetNodes.map((n, idx) => {
            const actionObj = parseJsonObject<Record<string, any>>(n.actionJson, {});
            if (n.mediaId) {
              actionObj.mediaId = n.mediaId;
            }
            return {
              ...n,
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
        applyFlowToEditor(saved, false);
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
    setModalChannelNumber(defaultAcc?.displayPhone || "");
    setModalWabaId(defaultAcc?.wabaId || "");
    setModalPhoneNumberId(defaultAcc?.phoneNumberId || "");
    setModalActive(true);
    setFlowModalOpen(true);
  };

  const openEditFlowModal = (flow: ChatbotFlowItem) => {
    setFlowModalEditingId(flow.id);
    setModalBotName(flow.name);
    setModalChannelNumber(flow.channelNumber || "");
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

    const saved = await persistFlowState({
      overrideId: flowModalEditingId || "",
      overrideName: cleanName,
      overrideChannelNumber: modalChannelNumber.trim(),
      overrideWabaAccountId: modalWabaId || null,
      overridePhoneNumberId: modalPhoneNumberId || null,
      overrideNodes: existing ? hydrateFlowNodes(existing.nodes || []) : [],
      nextActive: modalActive,
      nextPublished: modalActive ? Boolean(existing?.isPublished) : false,
      actionLabel: flowModalEditingId ? "Flow updated" : "Flow added successfully",
    });

    if (saved) {
      setFlowModalOpen(false);
    }
  };

  const handleToggleFlowCardActive = async (flow: ChatbotFlowItem) => {
    const nextActive = !flow.isActive;
    await persistFlowState({
      overrideId: flow.id,
      overrideName: flow.name,
      overrideChannelNumber: flow.channelNumber || "",
      overrideWabaAccountId: flow.wabaAccountId || null,
      overridePhoneNumberId: flow.phoneNumberId || null,
      overrideNodes: hydrateFlowNodes(flow.nodes || []),
      nextActive,
      nextPublished: nextActive ? Boolean(flow.isPublished) : false,
      actionLabel: nextActive ? "Bot activated" : "Bot deactivated",
    });
  };

  const handleConfirmRelaunch = async () => {
    if (!relaunchTargetFlow) return;
    const target = relaunchTargetFlow;
    setRelaunchTargetFlow(null);
    await persistFlowState({
      overrideId: target.id,
      overrideName: target.name,
      overrideChannelNumber: target.channelNumber || "",
      overrideWabaAccountId: target.wabaAccountId || null,
      overridePhoneNumberId: target.phoneNumberId || null,
      overrideNodes: hydrateFlowNodes(target.nodes || []),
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
        setFlows((prev) => prev.filter((f) => f.id !== target.id));
        if (activeFlowId === target.id) {
          setActiveFlowId("");
          setNodes([]);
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

  // Upload media to /api/media/upload and store returned mediaId on node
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
        if (saved?.id) targetFlowId = saved.id;
      }

      if (!targetFlowId) {
        setStatusBanner({ type: "error", text: "Save flow before running live test." });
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
          text: `Live test executed on ${cleanPhone} (${data.result?.status || "DONE"})`,
        });
      } else {
        setStatusBanner({ type: "error", text: data?.error || "Live test failed." });
      }
    } catch (err: any) {
      setStatusBanner({ type: "error", text: err?.message || "Error running live test." });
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

  const insertVariableIntoBody = (variableToken: string) => {
    if (!activeEditNode) return;
    const cur = activeEditNode.bodyText || "";
    updateNodeByKey(activeEditNode.nodeKey, {
      bodyText: cur ? `${cur} ${variableToken}` : variableToken,
    });
  };

  return (
    <div className="w-full max-w-none min-w-0 space-y-3 text-xs font-sans">
      {statusBanner && (
        <div
          className={`w-full rounded-xl px-4 py-2.5 font-semibold border flex items-center justify-between ${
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

      {screenView === "LIST" ? (
        <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Link href="/dashboard" className="hover:text-emerald-600">
                  🏠 Home
                </Link>
                <span>›</span>
                <Link href="/dashboard/automation" className="hover:text-emerald-600">
                  Whatsapp
                </Link>
                <span>›</span>
                <span className="text-emerald-600 font-semibold">Chatbot Flows</span>
              </div>
              <h1 className="text-base font-bold text-slate-800">
                WhatsApp Chatbot Flows
              </h1>
            </div>

            <Link
              href="/dashboard/automation"
              className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold px-3 py-1.5 rounded-lg bg-white"
            >
              ⬅ Back
            </Link>
          </div>

          {/* Green Banner Bar */}
          <div className="w-full bg-emerald-600 text-white font-bold text-center py-2.5 px-4 rounded-xl shadow-2xs">
            Chatbot
          </div>

          {/* + Add Chatbot Flow Button */}
          <div>
            <button
              type="button"
              onClick={openCreateFlowModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg cursor-pointer transition inline-flex items-center gap-1.5"
            >
              <span>+</span>
              <span>Add Chatbot Flow</span>
            </button>
          </div>

          {/* Filter Bar */}
          <div className="w-full border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40">
            <div className="text-xs font-bold text-slate-700">Name</div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Enter Flow Name"
                className="flex-1 min-w-[220px] border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setAppliedSearch(searchQuery)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg cursor-pointer inline-flex items-center gap-1.5"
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
                className="border border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-bold px-4 py-2 rounded-lg cursor-pointer bg-white inline-flex items-center gap-1.5"
              >
                <span>↺</span>
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Flows Cards Grid */}
          {loading ? (
            <div className="py-12 text-center text-slate-400">Loading chatbot flows...</div>
          ) : filteredFlows.length === 0 ? (
            <div className="py-14 text-center space-y-2 border border-dashed border-slate-200 rounded-2xl">
              <div className="text-3xl">🤖</div>
              <div className="text-sm font-bold text-slate-700">No Chatbot Flows Found</div>
              <div className="text-xs text-slate-400">
                Click &quot;+ Add Chatbot Flow&quot; to create your first flow.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredFlows.map((flow) => (
                <div
                  key={flow.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-4 hover:border-emerald-300 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => applyFlowToEditor(flow, true)}
                        className="text-sm font-bold text-emerald-700 hover:underline text-left truncate cursor-pointer"
                      >
                        {flow.name}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFlowCardActive(flow)}
                        aria-label="Toggle Active"
                        className={`w-10 h-5 rounded-full transition p-0.5 cursor-pointer shrink-0 ${
                          flow.isActive ? "bg-emerald-500" : "bg-slate-300"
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
                        <span className="font-mono">
                          {flow.channelNumber || flow.phoneNumberId || "All Channels"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <span>🕒</span>
                        <span>
                          {flow.nodes?.length || 0} steps •{" "}
                          {flow.isPublished ? "Published" : "Draft"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openEditFlowModal(flow)}
                      title="Edit Bot Info"
                      className="w-7 h-7 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center cursor-pointer"
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      onClick={() => applyFlowToEditor(flow, true)}
                      title="Open Flow Builder"
                      className="w-7 h-7 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold flex items-center justify-center cursor-pointer"
                    >
                      ⚙
                    </button>
                    <button
                      type="button"
                      onClick={() => setRelaunchTargetFlow(flow)}
                      title="Relaunch Chatbot Flow"
                      className="w-7 h-7 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold flex items-center justify-center cursor-pointer"
                    >
                      ↻
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetFlow(flow)}
                      title="Delete Flow"
                      className="w-7 h-7 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold flex items-center justify-center cursor-pointer"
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
        /* ================= FULL-BLEED CANVAS VIEW ================= */
        <div className="relative w-full min-h-[680px] bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
          {/* Top Floating Flow Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 bg-white z-20">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScreenView("LIST")}
                className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
              >
                ← Flows
              </button>

              <div className="border border-emerald-500 text-emerald-700 bg-emerald-50/40 font-bold px-3 py-1 rounded-lg">
                {flowName || "Test Chat Boat"}
              </div>

              <button
                type="button"
                onClick={() => setTestDrawerOpen((prev) => !prev)}
                className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-3 py-1.5 rounded-lg cursor-pointer"
              >
                🧪 Live Test
              </button>
            </div>

            <div className="flex items-center gap-2">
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
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-1.5 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Set Live"}
              </button>
            </div>
          </div>

          {/* Canvas Area */}
          <div
            onClick={() => setNodeMenuAnchorKey(null)}
            className="relative w-full h-[620px] overflow-auto p-8"
            style={{
              backgroundImage: "radial-gradient(#cbd5e1 1.2px, transparent 1.2px)",
              backgroundSize: "18px 18px",
            }}
          >
            <div
              className="inline-flex items-start gap-16 min-w-max origin-top-left transition-transform"
              style={{ transform: `scale(${zoomPercent / 100})` }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Start Trigger Node Card */}
              <div className="relative flex items-center">
                <div className="w-60 bg-white rounded-xl border-2 border-emerald-500 shadow-sm overflow-hidden">
                  <div className="bg-emerald-600 text-white font-bold px-3 py-2 flex items-center gap-2">
                    <span>⚡</span>
                    <span>Start Trigger</span>
                  </div>
                  <div className="p-3 space-y-2.5">
                    <div className="text-[11px] text-slate-500">
                      Tap below to add or edit keywords.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditNodeDrawerKey(null);
                        setTriggerDrawerOpen(true);
                      }}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-3 rounded-lg cursor-pointer"
                    >
                      + Keyword
                    </button>
                    {keywordList.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {keywordList.map((kw) => (
                          <span
                            key={kw}
                            className="text-[10px] font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Connector + Button from Trigger */}
                <div className="relative flex items-center">
                  <div className="w-10 border-t-2 border-dashed border-slate-400" />
                  <button
                    type="button"
                    onClick={() =>
                      setNodeMenuAnchorKey((prev) =>
                        prev === "trigger" ? null : "trigger"
                      )
                    }
                    className="w-6 h-6 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center shadow-xs cursor-pointer z-10"
                  >
                    +
                  </button>
                  <div className="w-10 border-t-2 border-dashed border-slate-400" />

                  {nodeMenuAnchorKey === "trigger" && (
                    <div className="absolute left-12 top-8 w-64 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-1.5 space-y-0.5">
                      {MODULE_CATALOG.map((mod) => (
                        <button
                          key={mod.type}
                          type="button"
                          onClick={() => handleAddNodeAfter(mod.type, null)}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                        >
                          <span>{mod.icon}</span>
                          <span className="text-[11px] font-bold text-slate-800 truncate">
                            {mod.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Flow Step Nodes Chain */}
              {nodes.map((node, index) => {
                const isSelected =
                  editNodeDrawerKey === node.nodeKey || selectedNodeKey === node.nodeKey;
                const modMeta = MODULE_CATALOG.find((m) => m.type === node.messageType);

                return (
                  <div key={node.nodeKey} className="relative flex items-center">
                    <div
                      onClick={() => {
                        setSelectedNodeKey(node.nodeKey);
                        setTriggerDrawerOpen(false);
                        setEditNodeDrawerKey(node.nodeKey);
                      }}
                      className={`w-60 bg-white rounded-xl border shadow-sm cursor-pointer transition overflow-hidden ${
                        isSelected
                          ? "border-emerald-600 ring-2 ring-emerald-500/20"
                          : "border-slate-200 hover:border-emerald-300"
                      }`}
                    >
                      <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span>{modMeta?.icon || "💬"}</span>
                          <span className="font-bold text-slate-800 truncate">
                            {node.title || modMeta?.label || `Step ${index + 1}`}
                          </span>
                        </div>
                        <button
                          type="button"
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

                      <div className="p-3 space-y-1.5">
                        <div className="text-[11px] text-slate-600 line-clamp-2 min-h-[28px]">
                          {node.bodyText || node.mediaName || "Configure message & actions"}
                        </div>
                        {node.mediaId && (
                          <div className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded truncate">
                            ID: {node.mediaId}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Outgoing Connector + Button */}
                    <div className="relative flex items-center">
                      <div className="w-10 border-t-2 border-dashed border-slate-400" />
                      <button
                        type="button"
                        onClick={() =>
                          setNodeMenuAnchorKey((prev) =>
                            prev === node.nodeKey ? null : node.nodeKey
                          )
                        }
                        className="w-6 h-6 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center shadow-xs cursor-pointer z-10"
                      >
                        +
                      </button>
                      {index < nodes.length - 1 && (
                        <div className="w-10 border-t-2 border-dashed border-slate-400" />
                      )}

                      {nodeMenuAnchorKey === node.nodeKey && (
                        <div className="absolute left-12 top-8 w-64 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-1.5 space-y-0.5">
                          {MODULE_CATALOG.map((mod) => (
                            <button
                              key={mod.type}
                              type="button"
                              onClick={() => handleAddNodeAfter(mod.type, node.nodeKey)}
                              className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                            >
                              <span>{mod.icon}</span>
                              <span className="text-[11px] font-bold text-slate-800 truncate">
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

          {/* Bottom-Left Canvas Zoom & Controls Bar */}
          <div className="absolute bottom-4 left-4 z-20 inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl shadow-sm p-1">
            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.max(70, z - 10))}
              className="w-7 h-7 rounded-lg hover:bg-slate-100 font-bold cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.min(130, z + 10))}
              className="w-7 h-7 rounded-lg hover:bg-slate-100 font-bold cursor-pointer"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => setZoomPercent(100)}
              className="px-2 h-7 rounded-lg hover:bg-slate-100 font-mono text-[11px] font-semibold cursor-pointer"
            >
              {zoomPercent}%
            </button>
          </div>

          {/* Right Slide-Over Drawer: Whatsapp Event Keyword */}
          {triggerDrawerOpen && (
            <div className="fixed inset-y-0 right-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col justify-between">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">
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
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Trigger Match Mode
                  </label>
                  <select
                    value={triggerType}
                    onChange={(e) => setTriggerType(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-slate-50 font-semibold text-slate-800"
                  >
                    <option value="CONTAINS">Message contains</option>
                    <option value="KEYWORD">Exact keyword match</option>
                    <option value="FIRST_MESSAGE">First user message</option>
                    <option value="ANY_MESSAGE">Any message</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold text-slate-600">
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
                      className="flex-1 border border-slate-300 rounded-lg px-3 py-2 bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddKeyword}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      + Add Keyword
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleAddKeyword();
                        setTriggerDrawerOpen(false);
                        setStatusBanner({
                          type: "success",
                          text: "Trigger Keyword saved in flow draft.",
                        });
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-1.5 rounded-lg cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500">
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
                          className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-lg font-semibold"
                        >
                          <span>{kw}</span>
                          <button
                            type="button"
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

          {/* Right Slide-Over Drawer: Edit Node */}
          {activeEditNode && (
            <div className="fixed inset-y-0 right-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col justify-between">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Edit Node</h3>
                  <p className="text-[11px] text-slate-400">
                    Configure message, media ID, buttons, API or routing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditNodeDrawerKey(null)}
                  className="text-slate-400 hover:text-slate-700 font-bold px-2 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Node Title
                  </label>
                  <input
                    type="text"
                    value={activeEditNode.title}
                    onChange={(e) =>
                      updateNodeByKey(activeEditNode.nodeKey, { title: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Header Text (Optional)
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
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  />
                </div>

                {/* Variable Quick Insert Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Insert Variable:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {["{{name}}", "{{phone}}", "{{user_answer}}"].map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => insertVariableIntoBody(tok)}
                        className="text-[10px] font-mono bg-white hover:bg-emerald-50 border border-slate-200 px-2 py-0.5 rounded cursor-pointer"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Media Upload via /api/media/upload -> saves mediaId */}
                {activeEditNode.messageType === "SEND_MESSAGE" && (
                  <div className="space-y-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Media Attachment</span>
                      <span className="text-[10px] text-emerald-700 font-semibold">
                        Uses Meta Media ID
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/*,audio/*,application/pdf"
                        disabled={uploadingMedia}
                        onChange={(e) => handleMediaUpload(e, activeEditNode.nodeKey)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingMedia}
                        onClick={() => fileInputRef.current?.click()}
                        className="border border-slate-300 hover:bg-white bg-slate-100 text-slate-800 font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                      >
                        {uploadingMedia ? "Uploading..." : "Choose File"}
                      </button>
                      <span className="text-[11px] text-slate-500 truncate">
                        {activeEditNode.mediaName || "No file chosen"}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Meta Media ID / Public Media Link
                      </label>
                      <input
                        type="text"
                        value={activeEditNode.mediaId || activeEditNode.mediaUrl || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateNodeByKey(activeEditNode.nodeKey, {
                            mediaId: val,
                            mediaUrl: val,
                          });
                        }}
                        placeholder="Auto-filled mediaId or https://..."
                        className="w-full border border-slate-300 rounded-lg px-3 py-1.5 bg-white font-mono text-[11px]"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Message / Prompt Text
                  </label>
                  <textarea
                    rows={4}
                    value={activeEditNode.bodyText}
                    onChange={(e) =>
                      updateNodeByKey(activeEditNode.nodeKey, {
                        bodyText: e.target.value,
                      })
                    }
                    placeholder="Please enter the text message..."
                    className="w-full border border-slate-300 rounded-lg p-2.5 bg-white"
                  />
                </div>

                {activeEditNode.messageType === "ASK_QUESTION" && (
                  <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Validation
                      </label>
                      <select
                        value={selectedAction.validationType || "ANY"}
                        onChange={(e) =>
                          updateSelectedAction({ validationType: e.target.value })
                        }
                        className="w-full border border-slate-300 rounded-lg p-1.5 bg-white"
                      >
                        <option value="ANY">Any Text</option>
                        <option value="EMAIL">Email</option>
                        <option value="PHONE">Phone</option>
                        <option value="NUMBER">Number</option>
                        <option value="DATE">Date</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Save Variable
                      </label>
                      <input
                        type="text"
                        value={selectedAction.saveAsVariable || "user_answer"}
                        onChange={(e) =>
                          updateSelectedAction({ saveAsVariable: e.target.value })
                        }
                        className="w-full border border-slate-300 rounded-lg p-1.5 bg-white font-mono"
                      />
                    </div>
                  </div>
                )}

                {activeEditNode.messageType === "QUESTION_BUTTON" && (
                  <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Buttons (Max 3)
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
                    {(selectedOptions.buttons || []).map((btn, idx) => (
                      <div key={btn.id || idx} className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={btn.title}
                          onChange={(e) => {
                            const nextBtns = [...(selectedOptions.buttons || [])];
                            nextBtns[idx] = {
                              ...nextBtns[idx],
                              title: e.target.value.slice(0, 20),
                            };
                            updateSelectedOptions({ buttons: nextBtns });
                          }}
                          className="border border-slate-300 rounded-lg p-1.5 bg-white"
                        />
                        <select
                          value={btn.nextNodeKey || ""}
                          onChange={(e) => {
                            const nextBtns = [...(selectedOptions.buttons || [])];
                            nextBtns[idx] = {
                              ...nextBtns[idx],
                              nextNodeKey: e.target.value,
                            };
                            updateSelectedOptions({ buttons: nextBtns });
                          }}
                          className="border border-slate-300 rounded-lg p-1.5 bg-white"
                        >
                          <option value="">Next Step</option>
                          {nodes.map((n) => (
                            <option key={n.nodeKey} value={n.nodeKey}>
                              → {n.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                {activeEditNode.messageType === "WEBHOOK_CONFIG" && (
                  <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={selectedAction.method || "POST"}
                        onChange={(e) =>
                          updateSelectedAction({ method: e.target.value })
                        }
                        className="border border-slate-300 rounded-lg p-1.5 bg-white font-bold"
                      >
                        <option value="GET">GET</option>
                        <option value="POST">POST</option>
                      </select>
                      <input
                        type="text"
                        value={selectedAction.url || ""}
                        onChange={(e) => updateSelectedAction({ url: e.target.value })}
                        placeholder="https://api.example.com"
                        className="col-span-2 border border-slate-300 rounded-lg p-1.5 bg-white font-mono"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={selectedAction.bodyJson || ""}
                      onChange={(e) =>
                        updateSelectedAction({ bodyJson: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-lg p-1.5 bg-white font-mono"
                    />
                  </div>
                )}

                {activeEditNode.messageType === "DELAY" && (
                  <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Delay Seconds
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={selectedAction.seconds || 2}
                      onChange={(e) =>
                        updateSelectedAction({ seconds: Number(e.target.value) || 1 })
                      }
                      className="w-full border border-slate-300 rounded-lg p-1.5 bg-white font-mono"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Next Step After Node
                  </label>
                  <select
                    value={activeEditNode.nextNodeKey || ""}
                    onChange={(e) =>
                      updateNodeByKey(activeEditNode.nodeKey, {
                        nextNodeKey: e.target.value || null,
                      })
                    }
                    className="w-full border border-slate-300 rounded-lg p-2 bg-slate-50"
                  >
                    <option value="">-- End / Wait --</option>
                    {nodes
                      .filter((n) => n.nodeKey !== activeEditNode.nodeKey)
                      .map((n) => (
                        <option key={n.nodeKey} value={n.nodeKey}>
                          → {n.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="p-4 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setEditNodeDrawerKey(null)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-lg cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          )}

          {/* Live Tester Slide-Over Drawer */}
          {testDrawerOpen && (
            <div className="fixed inset-y-0 right-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col justify-between">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">
                  Live Flow Tester & Logs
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
                    className="border border-slate-300 rounded-lg p-2 bg-slate-50 font-mono"
                  />
                  <input
                    type="text"
                    value={testCustomerName}
                    onChange={(e) => setTestCustomerName(e.target.value)}
                    placeholder="Test Name"
                    className="border border-slate-300 rounded-lg p-2 bg-slate-50"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={testInputText}
                    onChange={(e) => setTestInputText(e.target.value)}
                    placeholder="Incoming text (e.g. hi)"
                    className="flex-1 border border-slate-300 rounded-lg p-2 bg-slate-50"
                  />
                  <button
                    type="button"
                    disabled={testingNow}
                    onClick={handleRunLiveTest}
                    className="bg-slate-900 text-white font-bold px-4 py-2 rounded-lg cursor-pointer"
                  >
                    {testingNow ? "Testing..." : "Run"}
                  </button>
                </div>

                {testResult && (
                  <pre className="bg-slate-900 text-emerald-300 rounded-xl p-3 font-mono text-[10px] overflow-x-auto">
                    {JSON.stringify(testResult, null, 2)}
                  </pre>
                )}

                <div className="space-y-1.5">
                  {executionLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                    >
                      <div className="font-bold text-slate-800">{log.summary}</div>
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

      {/* ================= ADD / EDIT CHATBOT FLOW MODAL ================= */}
      {flowModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitFlowModal}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">Chatbot Flow</h3>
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
                <label className="block font-semibold text-slate-700">
                  Bot Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={modalBotName}
                  onChange={(e) => setModalBotName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Channel Number <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={modalChannelNumber}
                  onChange={(e) => {
                    const val = e.target.value;
                    setModalChannelNumber(val);
                    const matched = wabaAccounts.find(
                      (a) => a.displayPhone === val || a.phoneNumberId === val
                    );
                    if (matched) {
                      setModalWabaId(matched.wabaId);
                      setModalPhoneNumberId(matched.phoneNumberId);
                    }
                  }}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">-- Select Channel --</option>
                  {wabaAccounts.map((acc) => (
                    <option key={acc.id} value={acc.displayPhone}>
                      {acc.displayPhone}
                    </option>
                  ))}
                  {modalChannelNumber &&
                    !wabaAccounts.some(
                      (a) => a.displayPhone === modalChannelNumber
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
                    modalActive ? "bg-emerald-500" : "bg-slate-300"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      modalActive ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
                <span className="font-semibold text-slate-700">Active</span>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="submit"
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg cursor-pointer disabled:opacity-50"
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
                className="border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold px-4 py-2 rounded-lg cursor-pointer bg-white"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= RELAUNCH CONFIRMATION MODAL ================= */}
      {relaunchTargetFlow && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-500 text-2xl flex items-center justify-center mx-auto">
              !
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-800">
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
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg cursor-pointer"
              >
                Yes, relaunch it!
              </button>
              <button
                type="button"
                onClick={() => setRelaunchTargetFlow(null)}
                className="bg-rose-500 hover:bg-rose-600 text-white font-bold px-4 py-2 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE FLOW CONFIRMATION MODAL ================= */}
      {deleteTargetFlow && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-500 text-2xl flex items-center justify-center mx-auto">
              !
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-800">Are you sure?</h3>
              <p className="text-xs text-slate-500">
                Do you want to delete this chatbot flow and all its nodes?
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmDeleteFlow}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg cursor-pointer"
              >
                Yes, delete it!
              </button>
              <button
                type="button"
                onClick={() => setDeleteTargetFlow(null)}
                className="bg-rose-500 hover:bg-rose-600 text-white font-bold px-4 py-2 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE NODE CONFIRMATION MODAL ================= */}
      {deleteNodeConfirm && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-500 text-2xl flex items-center justify-center mx-auto">
              !
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-800">Are you sure?</h3>
              <p className="text-xs text-slate-500">
                You want to delete this node ({deleteNodeConfirm.title})?
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDeleteNode(deleteNodeConfirm.nodeKey, true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-lg cursor-pointer"
              >
                Reconnect to Parent
              </button>
              <button
                type="button"
                onClick={() => handleDeleteNode(deleteNodeConfirm.nodeKey, false)}
                className="bg-rose-500 hover:bg-rose-600 text-white font-bold px-3.5 py-2 rounded-lg cursor-pointer"
              >
                Delete Only
              </button>
              <button
                type="button"
                onClick={() => setDeleteNodeConfirm(null)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-3.5 py-2 rounded-lg cursor-pointer"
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