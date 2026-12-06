"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";

interface FlowComponentItem {
  id: string;
  type: string;
  label: string;
  text?: string;
}

interface FlowScreen {
  id: string;
  title: string;
  components: FlowComponentItem[];
}

interface FlowRecord {
  id: string;
  metaFlowId?: string | null;
  name: string;
  status: string;
  wabaId?: string | null;
  flowJson?: string | null;
  screens?: FlowScreen[];
}

interface WabaChannelOption {
  id: string;
  wabaId: string;
  phoneNumberId?: string | null;
  displayPhone?: string;
  displayName?: string;
  label: string;
}

interface FlowResponseItem {
  id: string;
  flowId?: string | null;
  metaFlowId?: string | null;
  flowName?: string;
  wabaId?: string | null;
  wabaChannelLabel?: string;
  customerPhone?: string;
  customerName?: string | null;
  rawJson?: string;
  parsedData?: Record<string, any> | null;
  chatSessionId?: string | null;
  revertCount?: number;
  lastRevertText?: string | null;
  lastRevertAt?: string | null;
  createdAt: string;
}

function resolveScreens(flow: FlowRecord | null): FlowScreen[] {
  if (!flow) return [];
  if (Array.isArray(flow.screens) && flow.screens.length > 0) {
    return flow.screens;
  }
  if (typeof flow.flowJson === "string" && flow.flowJson.trim()) {
    try {
      const parsed = JSON.parse(flow.flowJson);
      if (Array.isArray(parsed)) return parsed;
      if (Array.isArray(parsed?.screens)) return parsed.screens;
    } catch {
      return [];
    }
  }
  return [];
}

function FlowReportContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialFlowId = searchParams.get("flowId") || "";
  const initialMetaFlowId = searchParams.get("metaFlowId") || "";
  const initialWabaId = searchParams.get("wabaId") || "";

  const [wabaAccounts, setWabaAccounts] = useState<WabaChannelOption[]>([]);
  const [activeWabaId, setActiveWabaId] = useState<string>(initialWabaId);
  const [flows, setFlows] = useState<FlowRecord[]>([]);
  const [selectedFlow, setSelectedFlow] = useState<FlowRecord | null>(null);
  const [activeFlowId, setActiveFlowId] = useState<string>(initialFlowId);
  const [responses, setResponses] = useState<FlowResponseItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchText, setSearchText] = useState<string>("");
  const [revertFilter, setRevertFilter] = useState<"ALL" | "REVERTED" | "PENDING">("ALL");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const [jsonModalOpen, setJsonModalOpen] = useState<boolean>(false);
  const [jsonModalTitle, setJsonModalTitle] = useState<string>("");
  const [jsonModalBody, setJsonModalBody] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const loadReport = useCallback(
    async (opts?: { flowId?: string; wabaId?: string }) => {
      setLoading(true);
      setErrorMsg("");
      try {
        const params = new URLSearchParams();
        const fId = opts?.flowId !== undefined ? opts.flowId : activeFlowId;
        const wId = opts?.wabaId !== undefined ? opts.wabaId : activeWabaId;

        if (fId) params.set("flowId", fId);
        else if (initialMetaFlowId) params.set("metaFlowId", initialMetaFlowId);
        if (wId) params.set("wabaId", wId);

        const res = await fetch(
          `/api/automation/flows/report?${params.toString()}`,
          { cache: "no-store", credentials: "include" }
        );
        const data = await res.json();
        if (!res.ok || !data?.success) {
          setErrorMsg(data?.error || "Failed to load flow report.");
          return;
        }

        const loadedChannels: WabaChannelOption[] = Array.isArray(data.wabaAccounts)
          ? data.wabaAccounts
          : [];
        setWabaAccounts(loadedChannels);

        const resolvedWaba =
          wId || data.activeChannel?.wabaId || data.selectedFlow?.wabaId || "";
        if (!activeWabaId && resolvedWaba) {
          setActiveWabaId(resolvedWaba);
        }

        const loadedFlows: FlowRecord[] = Array.isArray(data.flows) ? data.flows : [];
        setFlows(loadedFlows);
        setSelectedFlow(data.selectedFlow || null);

        if (!fId && data.selectedFlow?.id) {
          setActiveFlowId(data.selectedFlow.id);
        }

        setResponses(Array.isArray(data.responses) ? data.responses : []);
      } catch {
        setErrorMsg("Network error while loading flow report.");
      } finally {
        setLoading(false);
      }
    },
    [activeFlowId, activeWabaId, initialMetaFlowId]
  );

  useEffect(() => {
    loadReport();
    const interval = setInterval(() => {
      loadReport();
    }, 8000);
    return () => clearInterval(interval);
  }, [loadReport]);

  const activeChannelSummary = useMemo(() => {
    const found = wabaAccounts.find((c) => c.wabaId === activeWabaId);
    if (found?.label) return found.label;
    if (wabaAccounts[0]?.label) return wabaAccounts[0].label;
    if (activeWabaId) return `Onboarded WABA - ${activeWabaId}`;
    return "All Onboarded WABA Channels";
  }, [wabaAccounts, activeWabaId]);

  const reportColumns = useMemo(() => {
    const cols: { key: string; label: string; altKeys: string[] }[] = [];
    const seen = new Set<string>();
    const ignored = new Set(["flow_token", "version", "screen"]);

    const screens = resolveScreens(selectedFlow);
    for (const scr of screens) {
      for (const comp of scr.components || []) {
        if (
          ["large_heading", "small_heading", "caption", "body", "image"].includes(
            comp.type
          )
        ) {
          continue;
        }
        const idKey = String(comp.id || "").replace(/[^a-zA-Z0-9_]+/g, "_");
        const labelSlug = String(comp.label || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_");

        if (idKey && !seen.has(idKey)) {
          seen.add(idKey);
          cols.push({
            key: idKey,
            label: String(comp.label || idKey).trim(),
            altKeys: [idKey, labelSlug, String(comp.label || "").trim()].filter(Boolean),
          });
        }
      }
    }

    for (const r of responses) {
      const obj = r.parsedData && typeof r.parsedData === "object" ? r.parsedData : {};
      for (const k of Object.keys(obj)) {
        if (ignored.has(k.toLowerCase())) continue;
        const alreadyCovered = cols.some(
          (c) => c.key === k || c.altKeys.includes(k)
        );
        if (!alreadyCovered && !seen.has(k)) {
          seen.add(k);
          cols.push({
            key: k,
            label: k.replace(/_/g, " "),
            altKeys: [k],
          });
        }
      }
    }

    return cols;
  }, [selectedFlow, responses]);

  const getCellValue = (
    parsedObj: Record<string, any>,
    col: { key: string; label: string; altKeys: string[] }
  ): string => {
    for (const candidate of col.altKeys) {
      if (
        parsedObj[candidate] !== undefined &&
        parsedObj[candidate] !== null &&
        parsedObj[candidate] !== ""
      ) {
        const val = parsedObj[candidate];
        return typeof val === "object" ? JSON.stringify(val) : String(val);
      }
    }
    const lowerTargets = col.altKeys.map((a) => a.toLowerCase());
    for (const [k, val] of Object.entries(parsedObj)) {
      const lk = k.toLowerCase();
      if (
        lowerTargets.some((t) => lk === t || lk.endsWith(`_${t}`)) &&
        val !== undefined &&
        val !== null &&
        val !== ""
      ) {
        return typeof val === "object" ? JSON.stringify(val) : String(val);
      }
    }
    return "-";
  };

  const filteredResponses = useMemo(() => {
    return responses.filter((r) => {
      const q = searchText.trim().toLowerCase();
      const matchesSearch =
        !q ||
        String(r.flowName || "").toLowerCase().includes(q) ||
        String(r.customerName || "").toLowerCase().includes(q) ||
        String(r.customerPhone || "").toLowerCase().includes(q) ||
        String(r.lastRevertText || "").toLowerCase().includes(q) ||
        JSON.stringify(r.parsedData || {}).toLowerCase().includes(q);

      const hasRevert = Boolean(r.lastRevertText);
      const matchesRevert =
        revertFilter === "ALL" ||
        (revertFilter === "REVERTED" && hasRevert) ||
        (revertFilter === "PENDING" && !hasRevert);

      return matchesSearch && matchesRevert;
    });
  }, [responses, searchText, revertFilter]);

  const totalSubmissions = responses.length;
  const revertedCount = responses.filter((r) => Boolean(r.lastRevertText)).length;
  const pendingRevertCount = totalSubmissions - revertedCount;

  const handleExportCsv = () => {
    if (filteredResponses.length === 0) return;
    const headers = [
      "Onboarded WABA Channel",
      "Flow Name",
      "Customer Name",
      "Mobile Number",
      "Submitted At",
      ...reportColumns.map((c) => c.label),
      "Customer Revert",
      "Revert Time",
    ];

    const escapeCsv = (val: unknown) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const rows = filteredResponses.map((r) => {
      const parsedObj =
        r.parsedData && typeof r.parsedData === "object" ? r.parsedData : {};
      const fieldValues = reportColumns.map((col) =>
        getCellValue(parsedObj, col)
      );
      return [
        r.wabaChannelLabel || activeChannelSummary,
        r.flowName || selectedFlow?.name || "WhatsApp Flow",
        r.customerName || "Customer",
        r.customerPhone || "",
        new Date(r.createdAt).toLocaleString(),
        ...fieldValues,
        r.lastRevertText || "No revert yet",
        r.lastRevertAt ? new Date(r.lastRevertAt).toLocaleString() : "",
      ]
        .map(escapeCsv)
        .join(",");
    });

    const csv = [headers.map(escapeCsv).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(selectedFlow?.name || "flow").replace(/\s+/g, "_")}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto text-xs font-sans">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-slate-400">
            Dashboard › Automation › WhatsApp Flows › Flow Report
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            WhatsApp Flow Report &amp; Customer Reverts
          </h1>
          <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold px-3 py-1 rounded-xl text-[11px]">
            <span>Onboarded Channel:</span>
            <span className="font-mono">{activeChannelSummary}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredResponses.length === 0}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
          >
            Export CSV Report
          </button>
          <button
            type="button"
            onClick={() => loadReport()}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh Report"}
          </button>
          <Link
            href="/dashboard/automation/flows"
            className="border border-slate-200 px-3.5 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-50"
          >
            ← Back to Flows
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 font-medium">
          {errorMsg}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-[11px] font-bold text-slate-400 uppercase">
            Total Flow Submissions
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {totalSubmissions}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-[11px] font-bold text-emerald-600 uppercase">
            Customer Reverted
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {revertedCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-[11px] font-bold text-amber-600 uppercase">
            Awaiting Revert
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {pendingRevertCount}
          </div>
        </div>
      </div>

      {/* Filters & Report Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">
                Onboarded WABA (Number - WABA ID - Name)
              </label>
              <select
                value={activeWabaId}
                onChange={(e) => {
                  const nextWaba = e.target.value;
                  setActiveWabaId(nextWaba);
                  setActiveFlowId("");
                  loadReport({ flowId: "", wabaId: nextWaba });
                }}
                className="border border-slate-300 rounded-xl px-3.5 py-2 bg-white font-bold text-slate-800 min-w-[290px]"
              >
                <option value="">All Onboarded WABA Channels</option>
                {wabaAccounts.map((ch) => (
                  <option key={ch.id} value={ch.wabaId}>
                    {ch.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">
                Select WhatsApp Flow
              </label>
              <select
                value={activeFlowId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setActiveFlowId(nextId);
                  router.replace(
                    `/dashboard/automation/flows/report?flowId=${encodeURIComponent(
                      nextId
                    )}${
                      activeWabaId
                        ? `&wabaId=${encodeURIComponent(activeWabaId)}`
                        : ""
                    }`
                  );
                  loadReport({ flowId: nextId, wabaId: activeWabaId });
                }}
                className="border border-slate-300 rounded-xl px-3.5 py-2 bg-white font-bold text-slate-800 min-w-[230px]"
              >
                {flows.length === 0 ? (
                  <option value="">No Flows Found</option>
                ) : (
                  flows.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.status})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">
                Search Customer / Flow / Revert
              </label>
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Flow, name, mobile, revert..."
                className="border border-slate-300 rounded-xl px-3.5 py-2 w-60 bg-white text-slate-800"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">
                Revert Filter
              </label>
              <select
                value={revertFilter}
                onChange={(e) =>
                  setRevertFilter(
                    e.target.value as "ALL" | "REVERTED" | "PENDING"
                  )
                }
                className="border border-slate-300 rounded-xl px-3.5 py-2 bg-white font-semibold text-slate-700"
              >
                <option value="ALL">All Submissions</option>
                <option value="REVERTED">Reverted Only</option>
                <option value="PENDING">No Revert Yet</option>
              </select>
            </div>
          </div>

          {selectedFlow?.metaFlowId && (
            <div className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
              Meta Flow ID: {selectedFlow.metaFlowId}
            </div>
          )}
        </div>

        {loading && responses.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            Loading flow report...
          </div>
        ) : filteredResponses.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            No submissions found for this flow.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-2.5 px-3 font-bold">#</th>
                  <th className="py-2.5 px-3 font-bold">WABA Channel</th>
                  <th className="py-2.5 px-3 font-bold">Flow Name</th>
                  <th className="py-2.5 px-3 font-bold">Customer</th>
                  <th className="py-2.5 px-3 font-bold">Submitted At</th>
                  {reportColumns.map((col) => (
                    <th key={col.key} className="py-2.5 px-3 font-bold">
                      {col.label}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 font-bold">Customer Revert</th>
                  <th className="py-2.5 px-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredResponses.map((r, idx) => {
                  const parsedObj =
                    r.parsedData && typeof r.parsedData === "object"
                      ? r.parsedData
                      : {};
                  const rawFormatted =
                    r.rawJson || JSON.stringify(parsedObj, null, 2);

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 align-top">
                      <td className="py-2.5 px-3 font-semibold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[10px] text-slate-700 whitespace-nowrap">
                        {r.wabaChannelLabel || activeChannelSummary}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                        {r.flowName || selectedFlow?.name || "WhatsApp Flow"}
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
                      {reportColumns.map((col) => (
                        <td
                          key={col.key}
                          className="py-2.5 px-3 font-semibold text-slate-800 max-w-[200px] break-words"
                        >
                          {getCellValue(parsedObj, col)}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 max-w-[240px]">
                        {r.lastRevertText ? (
                          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-emerald-900 space-y-1">
                            <div className="font-semibold break-words">
                              {r.lastRevertText}
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[10px] text-emerald-700">
                              <span>
                                {r.lastRevertAt
                                  ? new Date(r.lastRevertAt).toLocaleString()
                                  : ""}
                              </span>
                              <Link
                                href={`/dashboard/chats?phone=${encodeURIComponent(
                                  r.customerPhone || ""
                                )}`}
                                className="font-bold underline hover:text-emerald-900"
                              >
                                Open Chat ({r.revertCount || 1})
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">No revert yet</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCopied(false);
                              setJsonModalTitle(
                                `Flow Response — ${r.customerPhone || r.id}`
                              );
                              setJsonModalBody(rawFormatted);
                              setJsonModalOpen(true);
                            }}
                            className="border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            JSON
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              window.open(
                                `/api/automation/flows/responses/${encodeURIComponent(
                                  r.id
                                )}/download`,
                                "_blank",
                                "noopener,noreferrer"
                              )
                            }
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

      {/* JSON Modal */}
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
              <pre className="bg-slate-950 text-emerald-300 rounded-xl p-4 text-[11px] font-mono max-h-[380px] overflow-auto">
                {jsonModalBody}
              </pre>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(jsonModalBody);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  {copied ? "Copied ✓" : "Copy JSON"}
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
    </div>
  );
}

export default function WhatsAppFlowReportPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-slate-400">
          Loading Flow Report...
        </div>
      }
    >
      <FlowReportContent />
    </Suspense>
  );
}