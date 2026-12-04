"use client";

import React, { useState, useRef, useMemo, useCallback, useEffect } from "react";

type TopMenuTab = "BUILDER" | "AI_CHATBOT" | "WHATSAPP_FLOW" | "QR_CODE";

type NodeKind =
  | "SEND_MESSAGE"
  | "WHATSAPP_TEMPLATE"
  | "ASK_QUESTION"
  | "LOCATION_REQUEST"
  | "QUESTION_BUTTON"
  | "ACTION_BUTTON"
  | "WEBHOOK_CONFIG"
  | "MULTI_LIST"
  | "DYNAMIC_LIST"
  | "GOOGLE_SHEET"
  | "AGENT_NOTIFICATION"
  | "SEND_FLOW"
  | "DELAY"
  | "CAROUSEL_MESSAGE"
  | "CALENDAR_BOOKING"
  | "CATALOG_MESSAGE";

interface OutputPortDef {
  id: string;
  label: string;
}

interface FlowNodeItem {
  id: string;
  type: NodeKind;
  title: string;
  x: number;
  y: number;
  config: Record<string, any>;
}

interface FlowEdgeItem {
  id: string;
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
}

interface NodeCatalogItem {
  type: NodeKind;
  label: string;
  shortDesc: string;
  icon: string;
  badge: string;
  defaultConfig: Record<string, any>;
}

const TOP_MENU_TABS: { id: TopMenuTab; label: string; tag?: string }[] = [
  { id: "BUILDER", label: "1. Chatbot Builder" },
  { id: "AI_CHATBOT", label: "2. AI Chatbot", tag: "Soon" },
  { id: "WHATSAPP_FLOW", label: "3. WhatsApp Flow", tag: "Soon" },
  { id: "QR_CODE", label: "4. QR Code", tag: "Soon" },
];

const NODE_CATALOG: NodeCatalogItem[] = [
  {
    type: "SEND_MESSAGE",
    label: "SEND A MESSAGE",
    shortDesc: "Text ya media message bhejein",
    icon: "✉️",
    badge: "Message",
    defaultConfig: {
      text: "Hello {{name}}, welcome to our service!",
      mediaUrl: "",
    },
  },
  {
    type: "WHATSAPP_TEMPLATE",
    label: "WHATSAPP TEMPLATE",
    shortDesc: "Approved Meta template bhejein",
    icon: "💬",
    badge: "Template",
    defaultConfig: {
      templateName: "welcome_utility",
      language: "en_US",
      varsText: "{{name}}",
    },
  },
  {
    type: "ASK_QUESTION",
    label: "Ask A QUESTION MESSAGE",
    shortDesc: "Customer se jawab lein & variable mein save karein",
    icon: "❓",
    badge: "Input",
    defaultConfig: {
      question: "Aapka naam aur city kya hai?",
      saveAs: "customer_answer",
    },
  },
  {
    type: "LOCATION_REQUEST",
    label: "LOCATION REQUEST",
    shortDesc: "Customer ki location mangwayein",
    icon: "📍",
    badge: "Input",
    defaultConfig: {
      promptText: "Kripya apni live ya pinned location share karein.",
      saveAs: "user_location",
    },
  },
  {
    type: "QUESTION_BUTTON",
    label: "QUESTION BUTTON MESSAGE",
    shortDesc: "Max 3 buttons — har button se alag line khinchein",
    icon: "🔘",
    badge: "Branch",
    defaultConfig: {
      bodyText: "Aapko kis cheez ki jaankari chahiye?",
      buttons: ["Pricing", "Demo", "Support"],
    },
  },
  {
    type: "ACTION_BUTTON",
    label: "ACTION BUTTON",
    shortDesc: "Button click par URL, tag, ya flow action",
    icon: "⚡",
    badge: "Action",
    defaultConfig: {
      buttonText: "Visit Website",
      actionType: "URL",
      actionValue: "https://example.com",
    },
  },
  {
    type: "WEBHOOK_CONFIG",
    label: "WEBHOOK CONFIG",
    shortDesc: "External API call & Success/Error branch",
    icon: "🔗",
    badge: "API",
    defaultConfig: {
      method: "POST",
      url: "https://api.example.com/leads",
      saveResponseAs: "api_result",
    },
  },
  {
    type: "MULTI_LIST",
    label: "MULTI LIST",
    shortDesc: "Multiple options list — har option se line jodein",
    icon: "📋",
    badge: "Menu",
    defaultConfig: {
      headerText: "Our Services",
      bodyText: "Ek option chunein:",
      buttonLabel: "Select Option",
      options: ["Option 1", "Option 2", "Option 3", "Option 4"],
    },
  },
  {
    type: "DYNAMIC_LIST",
    label: "DYANMIC LIST",
    shortDesc: "API/variable se dynamic list options",
    icon: "🔄",
    badge: "Dynamic",
    defaultConfig: {
      bodyText: "Available options chunein:",
      buttonLabel: "View List",
      sourceVar: "{{dynamic_items}}",
      saveSelectedAs: "selected_item",
    },
  },
  {
    type: "GOOGLE_SHEET",
    label: "GOOGLE SHEET REPORT",
    shortDesc: "Lead / response Google Sheet mein save karein",
    icon: "📊",
    badge: "Sheet",
    defaultConfig: {
      sheetName: "Chatbot Leads",
      columnsMapping:
        "Name: {{name}}, Phone: {{phone}}, Answer: {{customer_answer}}",
    },
  },
  {
    type: "AGENT_NOTIFICATION",
    label: "AGENT NOTIFICATION",
    shortDesc: "Live agent ko alert aur chat handoff karein",
    icon: "🔔",
    badge: "Handoff",
    defaultConfig: {
      assignTeam: "Sales Team",
      noteText:
        "Customer {{name}} ({{phone}}) ne agent se baat karne ko kaha hai.",
    },
  },
  {
    type: "SEND_FLOW",
    label: "SEND FLOW MESSAGE",
    shortDesc: "Native WhatsApp Flow form bhejein",
    icon: "✈️",
    badge: "WA Flow",
    defaultConfig: {
      flowId: "flow_lead_form_01",
      ctaText: "Open Form",
      saveAs: "flow_form_data",
    },
  },
  {
    type: "DELAY",
    label: "DELAY",
    shortDesc: "Agle step se pehle wait karein",
    icon: "⏱️",
    badge: "Wait",
    defaultConfig: {
      duration: 5,
      unit: "seconds",
    },
  },
  {
    type: "CAROUSEL_MESSAGE",
    label: "SEND CAROUSEL MESSAGE",
    shortDesc: "Multiple cards (image + title + button) bhejein",
    icon: "🖼️",
    badge: "Cards",
    defaultConfig: {
      cards: [
        {
          title: "Plan Starter",
          subtitle: "Best for small business",
          button: "Select",
        },
        {
          title: "Plan Pro",
          subtitle: "Best for growing teams",
          button: "Select",
        },
      ],
    },
  },
  {
    type: "CALENDAR_BOOKING",
    label: "GOOGLE CALENDAR BOOKING",
    shortDesc: "Appointment / demo slot book karein",
    icon: "📅",
    badge: "Booking",
    defaultConfig: {
      calendarId: "primary",
      slotPrompt: "Apna pasandida slot chunein:",
      saveBookingAs: "booked_slot",
    },
  },
  {
    type: "CATALOG_MESSAGE",
    label: "CATALOG MESSAGE",
    shortDesc: "Product catalogue / items bhejein",
    icon: "🏪",
    badge: "Catalog",
    defaultConfig: {
      catalogId: "catalog_001",
      bodyText: "Hamara product catalogue dekhein:",
      productIds: "SKU_101, SKU_102",
    },
  },
];

function getOutputPortsForNode(node: FlowNodeItem): OutputPortDef[] {
  if (node.type === "QUESTION_BUTTON") {
    const btns: string[] = Array.isArray(node.config.buttons)
      ? node.config.buttons.filter(Boolean)
      : ["Option 1", "Option 2"];
    return btns.slice(0, 3).map((b, idx) => ({
      id: `btn_${idx}`,
      label: `Btn: ${b || `Button ${idx + 1}`}`,
    }));
  }
  if (node.type === "MULTI_LIST") {
    const opts: string[] = Array.isArray(node.config.options)
      ? node.config.options.filter(Boolean)
      : ["Option 1", "Option 2"];
    return opts.map((o, idx) => ({
      id: `opt_${idx}`,
      label: `Row: ${o || `Option ${idx + 1}`}`,
    }));
  }
  if (node.type === "WEBHOOK_CONFIG") {
    return [
      { id: "success", label: "On Success (200)" },
      { id: "error", label: "On Error / Fail" },
    ];
  }
  return [{ id: "next", label: "Next Step" }];
}

const INITIAL_NODES: FlowNodeItem[] = [
  {
    id: "node_start",
    type: "SEND_MESSAGE",
    title: "SEND A MESSAGE",
    x: 60,
    y: 90,
    config: {
      text: "Namaste {{name}}! Welcome to Fortius. Aap kya chahte hain?",
      mediaUrl: "",
    },
  },
  {
    id: "node_btns",
    type: "QUESTION_BUTTON",
    title: "QUESTION BUTTON MESSAGE",
    x: 380,
    y: 90,
    config: {
      bodyText: "Kripya neeche se ek button chunein:",
      buttons: ["Get Quote", "Catalog", "Talk to Agent"],
    },
  },
  {
    id: "node_ask_city",
    type: "ASK_QUESTION",
    title: "Ask A QUESTION MESSAGE",
    x: 720,
    y: 30,
    config: {
      question: "Aapki city aur requirement kya hai?",
      saveAs: "city_requirement",
    },
  },
  {
    id: "node_catalog",
    type: "CATALOG_MESSAGE",
    title: "CATALOG MESSAGE",
    x: 720,
    y: 220,
    config: {
      catalogId: "main_catalog",
      bodyText: "Ye rahe hamare products:",
      productIds: "PROD_1, PROD_2",
    },
  },
  {
    id: "node_agent",
    type: "AGENT_NOTIFICATION",
    title: "AGENT NOTIFICATION",
    x: 720,
    y: 410,
    config: {
      assignTeam: "Support Desk",
      noteText: "Customer {{phone}} wants live agent.",
    },
  },
];

const INITIAL_EDGES: FlowEdgeItem[] = [
  {
    id: "edge_1",
    fromNodeId: "node_start",
    fromPortId: "next",
    toNodeId: "node_btns",
  },
  {
    id: "edge_2",
    fromNodeId: "node_btns",
    fromPortId: "btn_0",
    toNodeId: "node_ask_city",
  },
  {
    id: "edge_3",
    fromNodeId: "node_btns",
    fromPortId: "btn_1",
    toNodeId: "node_catalog",
  },
  {
    id: "edge_4",
    fromNodeId: "node_btns",
    fromPortId: "btn_2",
    toNodeId: "node_agent",
  },
];

const STORAGE_KEY = "fortius_waba_visual_flow_v1";

export default function ChatbotFlowBuilderPage() {
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [activeTopTab, setActiveTopTab] = useState<TopMenuTab>("BUILDER");
  const [flowName, setFlowName] = useState("Main Customer Welcome Flow");
  const [triggerKeyword, setTriggerKeyword] = useState("hi, hello, menu");
  const [nodes, setNodes] = useState<FlowNodeItem[]>(INITIAL_NODES);
  const [edges, setEdges] = useState<FlowEdgeItem[]>(INITIAL_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("node_btns");
  const [statusBanner, setStatusBanner] = useState<string>("");

  const [draggingNode, setDraggingNode] = useState<{
    nodeId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const [connectingFrom, setConnectingFrom] = useState<{
    fromNodeId: string;
    fromPortId: string;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.flowName) setFlowName(parsed.flowName);
      if (parsed?.triggerKeyword) setTriggerKeyword(parsed.triggerKeyword);
      if (Array.isArray(parsed?.nodes) && parsed.nodes.length > 0) {
        setNodes(parsed.nodes);
        setSelectedNodeId(parsed.nodes[0].id);
      }
      if (Array.isArray(parsed?.edges)) {
        setEdges(parsed.edges);
      }
    } catch {
      // Ignore storage parse error
    }
  }, []);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const availableVariables = useMemo(() => {
    const vars = new Set<string>([
      "name",
      "phone",
      "last_message",
      "city_requirement",
      "api_result",
    ]);
    for (const n of nodes) {
      if (n.config?.saveAs) vars.add(String(n.config.saveAs).trim());
      if (n.config?.saveResponseAs)
        vars.add(String(n.config.saveResponseAs).trim());
      if (n.config?.saveSelectedAs)
        vars.add(String(n.config.saveSelectedAs).trim());
      if (n.config?.saveBookingAs)
        vars.add(String(n.config.saveBookingAs).trim());
    }
    return Array.from(vars).filter(Boolean);
  }, [nodes]);

  const addNodeFromCatalog = (item: NodeCatalogItem) => {
    const newId = `node_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const offset = (nodes.length % 5) * 35;
    const created: FlowNodeItem = {
      id: newId,
      type: item.type,
      title: item.label,
      x: 180 + offset,
      y: 120 + offset,
      config: JSON.parse(JSON.stringify(item.defaultConfig)),
    };
    setNodes((prev) => [...prev, created]);
    setSelectedNodeId(newId);
    setStatusBanner(
      `Added "${item.label}" — output port se line khinch kar connect karein.`
    );
  };

  const updateSelectedConfig = (key: string, value: any) => {
    if (!selectedNode) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNode.id
          ? { ...n, config: { ...n.config, [key]: value } }
          : n
      )
    );
  };

  const insertVariableIntoText = (currentText: string, varName: string) => {
    const token = `{{${varName}}}`;
    if (!currentText) return token;
    return `${currentText} ${token}`.trim();
  };

  const deleteNode = (nodeId: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) =>
      prev.filter((e) => e.fromNodeId !== nodeId && e.toNodeId !== nodeId)
    );
    if (selectedNodeId === nodeId) {
      setSelectedNodeId("");
    }
  };

  const removeEdge = (edgeId: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
  };

  const getPortPosition = useCallback(
    (nodeId: string, portId: string, kind: "in" | "out", nodeList = nodes) => {
      const node = nodeList.find((n) => n.id === nodeId);
      if (!node) return { x: 0, y: 0 };
      const nodeWidth = 240;
      if (kind === "in") {
        return { x: node.x, y: node.y + 42 };
      }
      const ports = getOutputPortsForNode(node);
      const idx = Math.max(
        0,
        ports.findIndex((p) => p.id === portId)
      );
      const baseTop = 76;
      const stepHeight = 28;
      return {
        x: node.x + nodeWidth,
        y: node.y + baseTop + idx * stepHeight,
      };
    },
    [nodes]
  );

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pointerX =
      e.clientX - rect.left + (canvasRef.current?.scrollLeft || 0);
    const pointerY =
      e.clientY - rect.top + (canvasRef.current?.scrollTop || 0);

    if (draggingNode) {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === draggingNode.nodeId
            ? {
                ...n,
                x: Math.max(12, Math.round(pointerX - draggingNode.offsetX)),
                y: Math.max(12, Math.round(pointerY - draggingNode.offsetY)),
              }
            : n
        )
      );
    }

    if (connectingFrom) {
      setConnectingFrom((prev) =>
        prev ? { ...prev, currentX: pointerX, currentY: pointerY } : null
      );
    }
  };

  const handleCanvasMouseUp = () => {
    setDraggingNode(null);
    setConnectingFrom(null);
  };

  const startConnecting = (
    e: React.MouseEvent,
    fromNodeId: string,
    fromPortId: string
  ) => {
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pos = getPortPosition(fromNodeId, fromPortId, "out");
    setConnectingFrom({
      fromNodeId,
      fromPortId,
      startX: pos.x,
      startY: pos.y,
      currentX: pos.x + 40,
      currentY: pos.y,
    });
  };

  const completeConnection = (e: React.MouseEvent, toNodeId: string) => {
    e.stopPropagation();
    if (!connectingFrom) return;
    if (connectingFrom.fromNodeId === toNodeId) {
      setConnectingFrom(null);
      return;
    }

    const exists = edges.some(
      (ed) =>
        ed.fromNodeId === connectingFrom.fromNodeId &&
        ed.fromPortId === connectingFrom.fromPortId &&
        ed.toNodeId === toNodeId
    );

    if (!exists) {
      setEdges((prev) => [
        ...prev,
        {
          id: `edge_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          fromNodeId: connectingFrom.fromNodeId,
          fromPortId: connectingFrom.fromPortId,
          toNodeId,
        },
      ]);
      setStatusBanner(
        "Line connected! Ek hi source se aap multiple nodes bhi jod sakte hain."
      );
    }
    setConnectingFrom(null);
  };

  const handleSaveFlow = () => {
    const payload = {
      flowName,
      triggerKeyword,
      nodes,
      edges,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setStatusBanner(
        `Flow "${flowName}" saved successfully (${nodes.length} steps, ${edges.length} lines).`
      );
    } catch {
      setStatusBanner("Unable to save flow in browser storage.");
    }
  };

  const handleExportJson = () => {
    const payload = { flowName, triggerKeyword, nodes, edges };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${
      flowName.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "chatbot_flow"
    }.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderBezierPath = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = Math.max(60, Math.abs(x2 - x1) * 0.45);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto text-xs font-sans">
      {/* Top 4-Menu Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2.5 flex flex-wrap items-center gap-2">
        {TOP_MENU_TABS.map((tab) => {
          const active = activeTopTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTopTab(tab.id)}
              className={`px-4 py-2 rounded-xl font-bold text-xs transition flex items-center gap-2 cursor-pointer ${
                active
                  ? "bg-emerald-600 text-white shadow-2xs"
                  : "bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span>{tab.label}</span>
              {tab.tag && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-200/80 text-slate-600"
                  }`}
                >
                  {tab.tag}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CHATBOT BUILDER */}
      {activeTopTab === "BUILDER" && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  Visual Chatbot Flow Builder
                </div>
                <input
                  type="text"
                  value={flowName}
                  onChange={(e) => setFlowName(e.target.value)}
                  className="text-base font-bold text-slate-900 border-b border-dashed border-slate-300 focus:border-emerald-600 focus:outline-none py-0.5 bg-transparent"
                  placeholder="Flow Name"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  Trigger Keywords:
                </span>
                <input
                  type="text"
                  value={triggerKeyword}
                  onChange={(e) => setTriggerKeyword(e.target.value)}
                  className="text-xs font-mono text-slate-800 bg-transparent focus:outline-none w-40"
                  placeholder="hi, menu"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2.5 py-1.5 rounded-xl">
                {nodes.length} Nodes · {edges.length} Lines
              </span>
              <button
                type="button"
                onClick={handleExportJson}
                className="border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                Export JSON
              </button>
              <button
                type="button"
                onClick={handleSaveFlow}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer shadow-2xs"
              >
                Save Flow
              </button>
            </div>
          </div>

          {statusBanner && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs font-medium">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner("")}
                className="text-emerald-700 font-bold ml-3 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left: Node Palette */}
            <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 space-y-2 max-h-[760px] overflow-y-auto">
              <div className="px-1 pb-1 border-b border-slate-100">
                <h2 className="font-bold text-slate-800 text-xs">
                  Flow Nodes (Click to Add)
                </h2>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Kisi bhi node ko canvas par laakar line khinch kar jodein
                </p>
              </div>

              <div className="space-y-1.5">
                {NODE_CATALOG.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addNodeFromCatalog(item)}
                    className="w-full text-left p-2.5 rounded-xl border border-slate-200/80 hover:border-emerald-400 hover:bg-emerald-50/40 transition flex items-start gap-2.5 cursor-pointer group"
                  >
                    <span className="text-base mt-0.5 shrink-0">{item.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-[11px] text-slate-800 truncate">
                          {item.label}
                        </span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                          {item.badge}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate mt-0.5">
                        {item.shortDesc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Center: Visual Line-Connecting Canvas */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600">
                  Tip: Node ke right side dot (●) se drag karke dusre node ke left dot (○) par chhodein
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNodes(INITIAL_NODES);
                    setEdges(INITIAL_EDGES);
                    setSelectedNodeId("node_btns");
                  }}
                  className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
                >
                  Reset Sample
                </button>
              </div>

              <div
                ref={canvasRef}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                className="relative w-full h-[700px] overflow-auto select-none"
                style={{
                  backgroundImage:
                    "radial-gradient(#cbd5e1 1.25px, transparent 1.25px)",
                  backgroundSize: "18px 18px",
                }}
              >
                <svg className="absolute inset-0 w-[1400px] h-[900px] pointer-events-none">
                  {edges.map((edge) => {
                    const start = getPortPosition(
                      edge.fromNodeId,
                      edge.fromPortId,
                      "out"
                    );
                    const end = getPortPosition(edge.toNodeId, "in", "in");
                    return (
                      <g key={edge.id}>
                        <path
                          d={renderBezierPath(start.x, start.y, end.x, end.y)}
                          fill="none"
                          stroke="#059669"
                          strokeWidth={2.5}
                        />
                        <circle cx={end.x} cy={end.y} r={4} fill="#059669" />
                      </g>
                    );
                  })}

                  {connectingFrom && (
                    <path
                      d={renderBezierPath(
                        connectingFrom.startX,
                        connectingFrom.startY,
                        connectingFrom.currentX,
                        connectingFrom.currentY
                      )}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth={2.5}
                      strokeDasharray="5 4"
                    />
                  )}
                </svg>

                {nodes.map((node) => {
                  const catalogMeta = NODE_CATALOG.find(
                    (c) => c.type === node.type
                  );
                  const ports = getOutputPortsForNode(node);
                  const isSelected = node.id === selectedNodeId;

                  return (
                    <div
                      key={node.id}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                        const rect = canvasRef.current?.getBoundingClientRect();
                        if (!rect) return;
                        const pointerX =
                          e.clientX -
                          rect.left +
                          (canvasRef.current?.scrollLeft || 0);
                        const pointerY =
                          e.clientY -
                          rect.top +
                          (canvasRef.current?.scrollTop || 0);
                        setDraggingNode({
                          nodeId: node.id,
                          offsetX: pointerX - node.x,
                          offsetY: pointerY - node.y,
                        });
                      }}
                      style={{ left: node.x, top: node.y, width: 240 }}
                      className={`absolute rounded-2xl bg-white border-2 transition-shadow cursor-grab active:cursor-grabbing ${
                        isSelected
                          ? "border-emerald-600 shadow-lg ring-2 ring-emerald-500/20"
                          : "border-slate-200 shadow-sm hover:border-slate-300"
                      }`}
                    >
                      <button
                        type="button"
                        title="Drop line here to connect"
                        onMouseUp={(e) => completeConnection(e, node.id)}
                        style={{ top: 34 }}
                        className="w-4 h-4 rounded-full bg-white border-2 border-emerald-600 hover:bg-emerald-600 absolute -left-2.5 z-10 cursor-pointer"
                      />

                      <div className="px-3 py-2.5 bg-slate-50 rounded-t-2xl border-b border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span>{catalogMeta?.icon || "⚡"}</span>
                          <span className="font-bold text-[11px] text-slate-900 truncate">
                            {node.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNode(node.id);
                          }}
                          className="text-slate-400 hover:text-rose-600 text-xs font-bold px-1 cursor-pointer"
                          title="Delete node"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="p-2.5 text-[10px] text-slate-600 space-y-1">
                        {node.type === "SEND_MESSAGE" && (
                          <div className="line-clamp-2 font-mono bg-slate-50 p-1.5 rounded">
                            {node.config.text || "Empty message"}
                          </div>
                        )}
                        {node.type === "ASK_QUESTION" && (
                          <div>
                            <div className="line-clamp-1">
                              {node.config.question}
                            </div>
                            <div className="text-emerald-700 font-mono font-semibold mt-0.5">
                              Save as:{" "}
                              {`{{${node.config.saveAs || "answer"}}}`}
                            </div>
                          </div>
                        )}
                        {node.type === "WEBHOOK_CONFIG" && (
                          <div className="font-mono text-[10px] truncate">
                            {node.config.method} · {node.config.url}
                          </div>
                        )}
                        {node.type === "DELAY" && (
                          <div className="font-mono">
                            Wait {node.config.duration || 5}{" "}
                            {node.config.unit || "seconds"}
                          </div>
                        )}
                        {![
                          "SEND_MESSAGE",
                          "ASK_QUESTION",
                          "WEBHOOK_CONFIG",
                          "DELAY",
                        ].includes(node.type) && (
                          <div className="text-slate-500">
                            {catalogMeta?.shortDesc}
                          </div>
                        )}
                      </div>

                      <div className="px-2.5 pb-2.5 space-y-1.5">
                        {ports.map((port) => (
                          <div
                            key={port.id}
                            className="relative flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-700"
                          >
                            <span className="truncate pr-2">{port.label}</span>
                            <button
                              type="button"
                              title={`Drag to connect (${port.label})`}
                              onMouseDown={(e) =>
                                startConnecting(e, node.id, port.id)
                              }
                              className="w-3.5 h-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 border-2 border-white shadow-xs shrink-0 cursor-crosshair"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Simple Step Settings & {{Variable}} Mention Helper */}
            <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h2 className="font-bold text-slate-900 text-xs">
                  Step Settings (Simple)
                </h2>
                <p className="text-[10px] text-slate-400">
                  Variable chip par click karke aasaani se mention karein
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Available Variables
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableVariables.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        if (!selectedNode) return;
                        if (selectedNode.type === "SEND_MESSAGE") {
                          updateSelectedConfig(
                            "text",
                            insertVariableIntoText(
                              selectedNode.config.text || "",
                              v
                            )
                          );
                        } else if (selectedNode.type === "ASK_QUESTION") {
                          updateSelectedConfig(
                            "question",
                            insertVariableIntoText(
                              selectedNode.config.question || "",
                              v
                            )
                          );
                        }
                      }}
                      className="text-[10px] font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 px-2 py-0.5 rounded-md cursor-pointer"
                    >
                      {`{{${v}}}`}
                    </button>
                  ))}
                </div>
              </div>

              {!selectedNode ? (
                <div className="text-slate-400 text-center py-8">
                  Kisi node par click karein uski setting edit karne ke liye.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="font-bold text-xs text-slate-900 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/70">
                    {selectedNode.title}
                  </div>

                  {selectedNode.type === "SEND_MESSAGE" && (
                    <>
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Message Text
                        </label>
                        <textarea
                          rows={3}
                          value={selectedNode.config.text || ""}
                          onChange={(e) =>
                            updateSelectedConfig("text", e.target.value)
                          }
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 focus:bg-white text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Media URL (Optional Image / PDF)
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.mediaUrl || ""}
                          onChange={(e) =>
                            updateSelectedConfig("mediaUrl", e.target.value)
                          }
                          placeholder="https://..."
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 focus:bg-white text-xs font-mono"
                        />
                      </div>
                    </>
                  )}

                  {selectedNode.type === "ASK_QUESTION" && (
                    <>
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Sawal (Question)
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.question || ""}
                          onChange={(e) =>
                            updateSelectedConfig("question", e.target.value)
                          }
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 focus:bg-white text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Jawab Kis Naam Se Save Karein?
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.saveAs || ""}
                          onChange={(e) =>
                            updateSelectedConfig(
                              "saveAs",
                              e.target.value.replace(/[^a-zA-Z0-9_]/g, "_")
                            )
                          }
                          placeholder="e.g. city"
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 focus:bg-white text-xs font-mono"
                        />
                      </div>
                    </>
                  )}

                  {selectedNode.type === "QUESTION_BUTTON" && (
                    <>
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Button Message Text
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.bodyText || ""}
                          onChange={(e) =>
                            updateSelectedConfig("bodyText", e.target.value)
                          }
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 focus:bg-white text-xs"
                        />
                      </div>
                      {[0, 1, 2].map((idx) => (
                        <div key={idx} className="space-y-1">
                          <label className="block font-semibold text-slate-600 text-[11px]">
                            Button {idx + 1} Label
                          </label>
                          <input
                            type="text"
                            value={selectedNode.config.buttons?.[idx] || ""}
                            onChange={(e) => {
                              const nextBtns = [
                                ...(selectedNode.config.buttons || []),
                              ];
                              nextBtns[idx] = e.target.value;
                              updateSelectedConfig(
                                "buttons",
                                nextBtns.filter((x) => x !== undefined)
                              );
                            }}
                            placeholder={`Button ${idx + 1}`}
                            className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 focus:bg-white text-xs"
                          />
                        </div>
                      ))}
                    </>
                  )}

                  {selectedNode.type === "WEBHOOK_CONFIG" && (
                    <>
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Method
                        </label>
                        <select
                          value={selectedNode.config.method || "POST"}
                          onChange={(e) =>
                            updateSelectedConfig("method", e.target.value)
                          }
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 text-xs font-bold"
                        >
                          <option value="POST">POST</option>
                          <option value="GET">GET</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          API / Webhook URL
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.url || ""}
                          onChange={(e) =>
                            updateSelectedConfig("url", e.target.value)
                          }
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 text-xs font-mono"
                        />
                      </div>
                    </>
                  )}

                  {selectedNode.type === "DELAY" && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Time
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={selectedNode.config.duration || 5}
                          onChange={(e) =>
                            updateSelectedConfig(
                              "duration",
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 text-xs font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block font-semibold text-slate-700">
                          Unit
                        </label>
                        <select
                          value={selectedNode.config.unit || "seconds"}
                          onChange={(e) =>
                            updateSelectedConfig("unit", e.target.value)
                          }
                          className="w-full border border-slate-300 rounded-xl p-2 bg-slate-50 text-xs"
                        >
                          <option value="seconds">Seconds</option>
                          <option value="minutes">Minutes</option>
                          <option value="hours">Hours</option>
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Outgoing Lines From This Step
                    </div>
                    {edges.filter((ed) => ed.fromNodeId === selectedNode.id)
                      .length === 0 ? (
                      <div className="text-[11px] text-slate-400">
                        Abhi koi line connect nahi hai.
                      </div>
                    ) : (
                      edges
                        .filter((ed) => ed.fromNodeId === selectedNode.id)
                        .map((ed) => {
                          const targetNode = nodes.find(
                            (n) => n.id === ed.toNodeId
                          );
                          return (
                            <div
                              key={ed.id}
                              className="flex items-center justify-between bg-slate-50 border border-slate-200/70 rounded-lg px-2.5 py-1.5 text-[11px]"
                            >
                              <span className="truncate">
                                <strong className="text-emerald-700">
                                  {ed.fromPortId}
                                </strong>{" "}
                                → {targetNode?.title || ed.toNodeId}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeEdge(ed.id)}
                                className="text-rose-600 font-bold ml-2 cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: AI CHATBOT (PLACEHOLDER) */}
      {activeTopTab === "AI_CHATBOT" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-10 text-center space-y-2">
          <div className="text-3xl">🤖</div>
          <h2 className="text-base font-bold text-slate-900">AI Chatbot</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Is section ki coding baad mein karenge.
          </p>
        </div>
      )}

      {/* TAB 3: WHATSAPP FLOW (PLACEHOLDER) */}
      {activeTopTab === "WHATSAPP_FLOW" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-10 text-center space-y-2">
          <div className="text-3xl">📲</div>
          <h2 className="text-base font-bold text-slate-900">WhatsApp Flow</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Is section ki coding baad mein karenge.
          </p>
        </div>
      )}

      {/* TAB 4: QR CODE (PLACEHOLDER) */}
      {activeTopTab === "QR_CODE" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-10 text-center space-y-2">
          <div className="text-3xl">🔳</div>
          <h2 className="text-base font-bold text-slate-900">QR Code</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Is section ki coding baad mein karenge.
          </p>
        </div>
      )}
    </div>
  );
}