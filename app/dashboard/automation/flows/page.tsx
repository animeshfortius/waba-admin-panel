"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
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
  | "date_picker"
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
  category: string;
  status: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  endpointUri?: string | null;
  screens?: FlowScreen[];
  updatedAt?: string;
}

interface FlowResponseItem {
  id: string;
  phone?: string;
  submittedAt: string;
  payload: Record<string, any>;
}

interface PaletteItem {
  group: "TEXT" | "INPUT" | "SELECTION" | "MEDIA";
  type: ComponentType;
  title: string;
  badge: string;
  defaultLabel: string;
  defaultText: string;
  options?: string[];
  imageUrl?: string;
}

const COMPONENT_PALETTE: PaletteItem[] = [
  { group: "TEXT", type: "large_heading", title: "Large heading", badge: "H1", defaultLabel: "Large heading", defaultText: "Large heading" },
  { group: "TEXT", type: "small_heading", title: "Small heading", badge: "H2", defaultLabel: "Small heading", defaultText: "Small heading" },
  { group: "TEXT", type: "caption", title: "Caption", badge: "T", defaultLabel: "Caption", defaultText: "Caption" },
  { group: "TEXT", type: "body", title: "Body", badge: "¶", defaultLabel: "Body", defaultText: "Body" },
  { group: "INPUT", type: "text_input", title: "Text", badge: "Aa", defaultLabel: "Label", defaultText: "" },
  { group: "INPUT", type: "number_input", title: "Number", badge: "#", defaultLabel: "Number", defaultText: "" },
  { group: "INPUT", type: "password_input", title: "Password", badge: "**", defaultLabel: "Password", defaultText: "" },
  { group: "INPUT", type: "email_input", title: "Email", badge: "@", defaultLabel: "Email", defaultText: "" },
  { group: "INPUT", type: "phone_input", title: "Phone", badge: "☎", defaultLabel: "Phone", defaultText: "" },
  { group: "INPUT", type: "date_picker", title: "Date Picker", badge: "📅", defaultLabel: "Select Date", defaultText: "" },
  { group: "SELECTION", type: "single_choice", title: "Single Choice", badge: "◉", defaultLabel: "Single Choice", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "multi_choice", title: "Multi Choice", badge: "☑", defaultLabel: "Multi Choice", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "dropdown", title: "Dropdown", badge: "▾", defaultLabel: "Dropdown", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "opt_in", title: "Opt-in", badge: "✓", defaultLabel: "Read terms & conditions", defaultText: "" },
  { group: "MEDIA", type: "image", title: "Image", badge: "🖼", defaultLabel: "Image", defaultText: "", imageUrl: "" },
];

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

export default function WhatsAppFlowsPage() {
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [activeTab, setActiveTab] = useState<"build" | "responses">("build");

  const [flows, setFlows] = useState<FlowRecord[]>([]);
  const [loadingFlows, setLoadingFlows] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [currentFlowId, setCurrentFlowId] = useState<string | null>(null);
  const [flowName, setFlowName] = useState<string>("New Flow");
  const [editingFlowName, setEditingFlowName] = useState<boolean>(false);
  const [flowCategory, setFlowCategory] = useState<string>("Customer support");
  const [flowStatus, setFlowStatus] = useState<string>("DRAFT");
  const [endpointUri, setEndpointUri] = useState<string>("");

  const [screens, setScreens] = useState<FlowScreen[]>([
    createDefaultScreen(1, "Screen 1"),
  ]);
  const [activeScreenId, setActiveScreenId] = useState<string>("scr_1");
  const [editingScreenTitle, setEditingScreenTitle] = useState<boolean>(false);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);

  const [responses, setResponses] = useState<FlowResponseItem[]>([]);
  const [savingDraft, setSavingDraft] = useState<boolean>(false);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [publishModalOpen, setPublishModalOpen] = useState<boolean>(false);
  const [modalFlowName, setModalFlowName] = useState<string>("");
  const [modalFlowCategory, setModalFlowCategory] =
    useState<string>("Customer support");

  const [endpointModalOpen, setEndpointModalOpen] = useState<boolean>(false);
  const [keyStatusText, setKeyStatusText] = useState<string>("");
  const [endpointActionLoading, setEndpointActionLoading] =
    useState<boolean>(false);

  const [bannerError, setBannerError] = useState<string>("");
  const [bannerSuccess, setBannerSuccess] = useState<string>("");

  const activeScreen = useMemo(() => {
    return screens.find((s) => s.id === activeScreenId) || screens[0];
  }, [screens, activeScreenId]);

  const fetchFlows = useCallback(async (syncMeta = false) => {
    setLoadingFlows(true);
    setBannerError("");
    try {
      const url = syncMeta
        ? "/api/automation/flows?sync=true"
        : "/api/automation/flows";
      const res = await fetch(url, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBannerError(data?.error || "Failed to load WhatsApp Flows.");
        setFlows([]);
        return;
      }
      setFlows(Array.isArray(data.flows) ? data.flows : []);
      if (syncMeta) {
        setBannerSuccess("Meta flows synced successfully.");
      }
    } catch {
      setBannerError("Network error while loading WhatsApp Flows.");
    } finally {
      setLoadingFlows(false);
    }
  }, []);

  useEffect(() => {
    fetchFlows(false);
  }, [fetchFlows]);

  const openNewFlowBuilder = () => {
    const first = createDefaultScreen(1, "Screen 1");
    setCurrentFlowId(null);
    setFlowName("New Flow");
    setFlowCategory("Customer support");
    setFlowStatus("DRAFT");
    setEndpointUri("");
    setScreens([first]);
    setActiveScreenId(first.id);
    setActiveTab("build");
    setPickerOpen(false);
    setResponses([]);
    setBannerError("");
    setBannerSuccess("");
    setViewMode("editor");
  };

  const openExistingFlow = (flow: FlowRecord) => {
    const loadedScreens =
      Array.isArray(flow.screens) && flow.screens.length > 0
        ? flow.screens
        : [createDefaultScreen(1, "Screen 1")];
    setCurrentFlowId(flow.id);
    setFlowName(flow.name || "Untitled Flow");
    setFlowCategory(flow.category || "Customer support");
    setFlowStatus(flow.status || "DRAFT");
    setEndpointUri(flow.endpointUri || "");
    setScreens(loadedScreens);
    setActiveScreenId(loadedScreens[0].id);
    setActiveTab("build");
    setPickerOpen(false);
    setBannerError("");
    setBannerSuccess("");
    setViewMode("editor");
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
      required: false,
      options: meta.options ? [...meta.options] : undefined,
      imageUrl: meta.imageUrl,
    };

    updateActiveScreen((scr) => ({
      ...scr,
      components: [...scr.components, newComp],
    }));
    setPickerOpen(false);
  };

  const updateComponent = (
    compId: string,
    patch: Partial<FlowComponentItem>
  ) => {
    updateActiveScreen((scr) => ({
      ...scr,
      components: scr.components.map((c) =>
        c.id === compId ? { ...c, ...patch } : c
      ),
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

    try {
      const res = await fetch("/api/automation/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: currentFlowId,
          name: finalName,
          category: finalCat,
          status: "DRAFT",
          endpointUri: endpointUri.trim() || undefined,
          screens,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBannerError(data?.error || "Failed to save draft.");
        return null;
      }

      setFlowName(finalName);
      setFlowCategory(finalCat);
      setFlowStatus("DRAFT");
      if (data.flow?.id) {
        setCurrentFlowId(data.flow.id);
      }
      setBannerSuccess("Flow draft saved successfully.");
      await fetchFlows(false);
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

    try {
      const res = await fetch("/api/automation/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: currentFlowId,
          name: cleanName,
          category: modalFlowCategory,
          status: "PUBLISHED",
          publish: true,
          endpointUri: endpointUri.trim() || undefined,
          screens,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBannerError(data?.error || "Failed to publish WhatsApp Flow.");
        return;
      }

      setFlowName(cleanName);
      setFlowCategory(modalFlowCategory);
      setFlowStatus(data.flow?.status || "PUBLISHED");
      if (data.flow?.id) {
        setCurrentFlowId(data.flow.id);
      }
      setPublishModalOpen(false);
      setBannerSuccess("WhatsApp Flow published successfully.");
      await fetchFlows(false);
    } catch {
      setBannerError("Network error while publishing WhatsApp Flow.");
    } finally {
      setPublishing(false);
    }
  };

  const handleEndpointAction = async (
    action: "generate_key" | "check_key" | "save_uri" | "health_check"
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
          endpointUri: endpointUri.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setKeyStatusText(data?.error || "Endpoint action failed.");
      } else {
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

  if (viewMode === "list") {
    return (
      <div className="space-y-5 max-w-7xl mx-auto text-xs font-sans">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-medium text-slate-400">
              Dashboard › Automation › WhatsApp Flows
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              3. WhatsApp Flows
            </h1>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Interactive WhatsApp forms & screens builder, Meta sync, endpoint configuration, aur responses.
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
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search flow name..."
              className="border border-slate-300 rounded-xl px-3.5 py-2 w-64 bg-white text-slate-800 focus:outline-none focus:border-emerald-600"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-300 rounded-xl px-3.5 py-2 bg-white font-semibold text-slate-700"
            >
              <option value="ALL">Status: All</option>
              <option value="DRAFT">DRAFT</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="APPROVED">APPROVED</option>
            </select>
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
              {filteredFlows.map((flow) => (
                <div
                  key={flow.id}
                  className="border border-slate-200 rounded-2xl p-4 bg-slate-50/40 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900 truncate">
                        {flow.name}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {flow.status || "DRAFT"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Category:{" "}
                      <span className="font-semibold text-slate-700">
                        {flow.category || "OTHER"}
                      </span>
                    </div>
                    {flow.metaFlowId && (
                      <div className="text-[10px] font-mono text-slate-400">
                        Meta ID: {flow.metaFlowId}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openExistingFlow(flow)}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
                    >
                      Open Builder
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-7xl mx-auto text-xs font-sans">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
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
            onClick={() => setActiveTab("responses")}
            className={`pb-1 border-b-2 cursor-pointer ${
              activeTab === "responses"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-400"
            }`}
          >
            Responses
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEndpointModalOpen(true)}
            className="border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold px-3.5 py-1.5 rounded-xl cursor-pointer"
          >
            Flow endpoint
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
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-3">
          <h2 className="font-bold text-sm text-slate-900">Responses</h2>
          {responses.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              No responses submitted for this flow yet.
            </div>
          ) : (
            <div className="space-y-2">
              {responses.map((r) => (
                <pre
                  key={r.id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] overflow-x-auto"
                >
                  {JSON.stringify(r, null, 2)}
                </pre>
              ))}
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
                  <button
                    key={scr.id}
                    type="button"
                    onClick={() => setActiveScreenId(scr.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl font-bold truncate cursor-pointer ${
                      isSelected
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-50 hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    {scr.title}
                  </button>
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
              {activeScreen?.components.map((comp) => (
                <div
                  key={comp.id}
                  className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[11px] uppercase tracking-wide text-slate-500">
                      {comp.type.replace("_", " ")}
                    </span>

                    <div className="flex items-center gap-3">
                      {![
                        "large_heading",
                        "small_heading",
                        "caption",
                        "body",
                        "image",
                      ].includes(comp.type) && (
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                          <span>Required</span>
                          <input
                            type="checkbox"
                            checked={Boolean(comp.required)}
                            onChange={(e) =>
                              updateComponent(comp.id, {
                                required: e.target.checked,
                              })
                            }
                          />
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

                  {["large_heading", "small_heading", "caption", "body"].includes(
                    comp.type
                  ) ? (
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
                  ) : comp.type === "image" ? (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={comp.imageUrl || ""}
                        onChange={(e) =>
                          updateComponent(comp.id, { imageUrl: e.target.value })
                        }
                        placeholder="Image URL (Accepted formats: JPG & PNG, Max 200KB)"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800"
                      />
                      <div className="text-[10px] text-slate-400">
                        Accepted formats: JPG & PNG. Max size: 200KB.
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={comp.label}
                        onChange={(e) =>
                          updateComponent(comp.id, { label: e.target.value })
                        }
                        placeholder="Field Label"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800"
                      />
                      {Array.isArray(comp.options) && (
                        <input
                          type="text"
                          value={comp.options.join(", ")}
                          onChange={(e) =>
                            updateComponent(comp.id, {
                              options: e.target.value
                                .split(",")
                                .map((o) => o.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="Options separated by comma"
                          className="w-full border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-[11px] text-slate-700"
                        />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {activeScreen && (
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  Footer Button
                </label>
                <input
                  type="text"
                  value={activeScreen.footerLabel}
                  maxLength={25}
                  onChange={(e) =>
                    updateActiveScreen((scr) => ({
                      ...scr,
                      footerLabel: e.target.value,
                    }))
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-800"
                />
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

                  {(["TEXT", "INPUT", "SELECTION", "MEDIA"] as const).map(
                    (grp) => (
                      <div key={grp} className="space-y-1.5">
                        <div className="text-[10px] font-bold text-slate-400">
                          {grp}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {COMPONENT_PALETTE.filter((p) => p.group === grp).map(
                            (item) => (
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
                            )
                          )}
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
                      return (
                        <div
                          key={comp.id}
                          className="border border-slate-200 rounded-xl p-2 bg-slate-50 text-center"
                        >
                          {comp.imageUrl ? (
                            <img
                              src={comp.imageUrl}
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
                        </div>
                        <div className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-400">
                          {comp.label || "Enter value"}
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

      {endpointModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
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
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-[11px] font-medium text-slate-800">
                  {keyStatusText}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-bold text-slate-800">
                  1. Generate & Register Key Pair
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
                  Generate & Register Key Pair
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="font-bold text-slate-800">
                  2. Verify Public Key
                </div>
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
                  4. Health Check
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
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
                  <option value="Customer support">Customer support</option>
                  <option value="Lead generation">Lead generation</option>
                  <option value="Appointment booking">Appointment booking</option>
                  <option value="Contact us">Contact us</option>
                  <option value="OTHER">OTHER</option>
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
    </div>
  );
}