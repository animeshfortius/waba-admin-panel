"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAgentPermittedChannels } from "@/lib/agentChannelFilter";

export default function ManageTemplatesPage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [templates, setTemplates] = useState<any[]>([]);
  const [wabaAccounts, setWabaAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWabaFilter, setSelectedWabaFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // Template Library Modal States
  const [showLibraryModal, setShowLibraryModal] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryTemplates, setLibraryTemplates] = useState<any[]>([]);
  const [librarySearch, setLibrarySearch] = useState("");
  const [libraryCategoryFilter, setLibraryCategoryFilter] = useState("ALL");
  const [libraryStatusFilter, setLibraryStatusFilter] = useState("ALL");
  const [libraryWabaFilter, setLibraryWabaFilter] = useState("ALL");
  const [creatingLibraryKey, setCreatingLibraryKey] = useState<string | null>(null);

  // Modals
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [payloadTemplate, setPayloadTemplate] = useState<any>(null);

  const loadData = useCallback(async (uid: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const query = uid ? `?userId=${encodeURIComponent(uid)}` : "";
      const res = await fetch(`/api/templates${query}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const permittedAccounts = getAgentPermittedChannels(data.wabaAccounts || []);
        const permittedWabaIds = permittedAccounts.map((a: any) => a.wabaId);
        const permittedPhones = permittedAccounts.map((a: any) => a.displayPhone);

        const dbTemplates = (data.templates || []).filter(
          (t: any) =>
            permittedWabaIds.includes(t.wabaId) || permittedPhones.includes(t.wabaNumber)
        );

        setTemplates(dbTemplates);
        setWabaAccounts(permittedAccounts);
      }
    } catch (err) {
      console.error("Failed to load templates:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const storedUserId = localStorage.getItem("userId") || "";
    if (storedUserId) {
      setUserId(storedUserId);
      loadData(storedUserId);
    } else {
      fetch("/api/admin/me")
        .then((res) => res.json())
        .then((data) => {
          const uid = data?.user?.id || "";
          setUserId(uid);
          loadData(uid);
        })
        .catch(() => loadData(""));
    }
  }, [loadData]);

  // Fetch Meta Templates for Template Library Modal
  const handleOpenTemplateLibrary = async () => {
    setShowLibraryModal(true);
    setLibraryLoading(true);
    try {
      const params = new URLSearchParams({ action: "FETCH_LIBRARY" });
      if (userId) params.set("userId", userId);
      if (libraryWabaFilter !== "ALL") params.set("wabaId", libraryWabaFilter);

      const res = await fetch(`/api/templates?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setLibraryTemplates(data.libraryTemplates || []);
      } else {
        alert("❌ " + (data.error || "Failed to fetch Meta template library"));
      }
    } catch {
      alert("❌ Network error loading Meta template library.");
    } finally {
      setLibraryLoading(false);
    }
  };

  // Select & Create Library Template in Panel with Live Status
  const handleSelectAndCreateInPanel = async (libTpl: any) => {
    const rowKey = `${libTpl.wabaId}_${libTpl.metaTemplateId || libTpl.name}_${libTpl.language}`;
    setCreatingLibraryKey(rowKey);
    try {
      const res = await fetch("/api/templates/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_FROM_LIBRARY",
          userId,
          wabaId: libTpl.wabaId,
          template: libTpl,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(
          `✅ "${libTpl.name}" created in panel! Live Status: ${
            data.template?.status || libTpl.status || "PENDING"
          }`
        );
        await loadData(userId, true);
        setShowLibraryModal(false);
      } else {
        alert("❌ " + (data.error || "Failed to create template in panel"));
      }
    } catch {
      alert("❌ Network error while creating template in panel.");
    } finally {
      setCreatingLibraryKey(null);
    }
  };

  // Retrieve & Sync All Meta Templates
  const handleRetrieveMetaTemplates = async () => {
    setSyncingAll(true);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RETRIEVE_ALL",
          userId,
          wabaId: wabaAccounts[0]?.wabaId || "DEFAULT",
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert("✅ " + data.message);
        loadData(userId);
      } else {
        alert("❌ Error: " + (data.error || "Failed to retrieve"));
      }
    } catch {
      alert("Network error syncing templates.");
    } finally {
      setSyncingAll(false);
    }
  };

  // Sync Single Template Live Status
  const handleSyncSingle = async (tpl: any) => {
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SYNC_SINGLE",
          userId,
          wabaId: tpl.wabaId,
          templateId: tpl.id,
          metaTemplateId: tpl.metaTemplateId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert(
          `✅ Live Status: ${data.template.status} | Category: ${data.template.category}`
        );
        loadData(userId, true);
      } else {
        alert("❌ Sync Error: " + data.error);
      }
    } catch {
      alert("Network error syncing template.");
    }
  };

  // Delete Template
  const handleDeleteTemplate = async (tpl: any) => {
    if (!confirm(`Delete template "${tpl.name}" permanently?`)) return;
    try {
      const res = await fetch(
        `/api/templates/manage?templateId=${tpl.id}&userId=${userId}`,
        {
          method: "DELETE",
        }
      );
      const data = await res.json();
      if (data.success) {
        alert("🗑️ " + data.message);
        loadData(userId);
      } else {
        alert("❌ Error: " + data.error);
      }
    } catch {
      alert("Network error deleting template.");
    }
  };

  const getStatusBadgeClass = (status?: string) => {
    const s = String(status || "PENDING").toUpperCase();
    if (s === "APPROVED") return "bg-emerald-100 text-emerald-700";
    if (s === "REJECTED") return "bg-rose-100 text-rose-700";
    if (s === "IN_REVIEW") return "bg-blue-100 text-blue-700 animate-pulse";
    return "bg-yellow-100 text-yellow-700";
  };

  const filteredTemplates = templates.filter((t) => {
    const matchesSearch =
      t.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.bodyText?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.wabaNumber?.includes(searchQuery);
    const matchesWaba =
      selectedWabaFilter === "ALL" || t.wabaId === selectedWabaFilter;
    const matchesStatus = statusFilter === "ALL" || t.status === statusFilter;
    const matchesCategory =
      categoryFilter === "ALL" || t.category === categoryFilter;
    return matchesSearch && matchesWaba && matchesStatus && matchesCategory;
  });

  const filteredLibraryTemplates = libraryTemplates.filter((t) => {
    const q = librarySearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.name?.toLowerCase().includes(q) ||
      t.bodyText?.toLowerCase().includes(q) ||
      t.language?.toLowerCase().includes(q) ||
      t.wabaNumber?.toLowerCase().includes(q);
    const matchesWaba =
      libraryWabaFilter === "ALL" || t.wabaId === libraryWabaFilter;
    const matchesCat =
      libraryCategoryFilter === "ALL" || t.category === libraryCategoryFilter;
    const matchesStatus =
      libraryStatusFilter === "ALL" || t.status === libraryStatusFilter;
    return matchesSearch && matchesWaba && matchesCat && matchesStatus;
  });

  return (
    <div className="w-full p-6 space-y-6 text-xs font-sans bg-gray-50/50 min-h-screen">
      {/* Top Header */}
      <div className="bg-white p-5 rounded-2xl border shadow-sm flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="text-gray-400 text-[11px]">
            Dashboard › WhatsApp Templates
          </div>
          <h1 className="text-xl font-bold text-gray-800">
            Manage WhatsApp Templates
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard/templates/create"
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-1.5"
          >
            + Create Templates
          </Link>

          <button
            type="button"
            onClick={handleOpenTemplateLibrary}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-sm cursor-pointer flex items-center gap-1.5"
          >
            📚 Template Library
          </button>

          <button
            type="button"
            onClick={handleRetrieveMetaTemplates}
            disabled={syncingAll}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-sm cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            {syncingAll ? "⏳ Retrieving..." : "🔄 Retrieve Meta Templates"}
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
        <div className="md:col-span-2">
          <input
            type="text"
            placeholder="Search by template name, text, or WABA..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full border rounded-xl px-3.5 py-2 bg-gray-50 focus:bg-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        <select
          value={selectedWabaFilter}
          onChange={(e) => setSelectedWabaFilter(e.target.value)}
          className="border rounded-xl px-3 py-2 bg-gray-50 font-medium text-gray-700 focus:outline-none"
        >
          <option value="ALL">All WABA Accounts</option>
          {wabaAccounts.map((acc) => (
            <option key={acc.id} value={acc.wabaId}>
              {acc.displayPhone} ({acc.displayName})
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="border rounded-xl px-3 py-2 bg-gray-50 font-medium text-gray-700 focus:outline-none"
        >
          <option value="ALL">All Categories</option>
          <option value="UTILITY">UTILITY</option>
          <option value="MARKETING">MARKETING</option>
          <option value="AUTHENTICATION">AUTHENTICATION</option>
        </select>

        <div className="flex items-center justify-between gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full border rounded-xl px-3 py-2 bg-gray-50 font-medium text-gray-700 focus:outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="APPROVED">APPROVED</option>
            <option value="PENDING">PENDING</option>
            <option value="IN_REVIEW">IN_REVIEW</option>
            <option value="REJECTED">REJECTED</option>
          </select>
          <span className="text-gray-400 whitespace-nowrap font-semibold">
            {filteredTemplates.length} records
          </span>
        </div>
      </div>

      {/* Full-Width Table */}
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100/80 text-gray-700 uppercase border-b font-bold text-[10px] tracking-wider">
                <th className="p-4">Name / Lang</th>
                <th className="p-4">WABA Number & ID</th>
                <th className="p-4 max-w-sm">Body Text</th>
                <th className="p-4">Category</th>
                <th className="p-4">Status</th>
                <th className="p-4">Created Date</th>
                <th className="p-4 text-center">API Payload</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="p-12 text-center text-gray-400 font-medium"
                  >
                    Loading templates...
                  </td>
                </tr>
              ) : filteredTemplates.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="p-12 text-center text-gray-400 font-medium"
                  >
                    No templates found. Click &ldquo;Template Library&rdquo; to
                    select from Meta or &ldquo;Retrieve Meta Templates&rdquo; to
                    sync.
                  </td>
                </tr>
              ) : (
                filteredTemplates.map((tpl) => (
                  <tr
                    key={tpl.id}
                    className="hover:bg-gray-50/80 transition align-top"
                  >
                    <td className="p-4 space-y-1">
                      <div className="font-bold text-gray-900 text-xs">
                        {tpl.name}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        Lang:{" "}
                        <span className="font-semibold">
                          {tpl.language || "en_US"}
                        </span>
                      </div>
                    </td>

                    <td className="p-4 space-y-1 font-mono text-[11px]">
                      <div className="font-bold text-emerald-700">
                        📱 {tpl.wabaNumber || "N/A"}
                      </div>
                      <div className="text-gray-400">
                        ID: {tpl.wabaId || "N/A"}
                      </div>
                    </td>

                    <td className="p-4 max-w-sm">
                      <p className="text-gray-700 whitespace-pre-wrap leading-relaxed line-clamp-3">
                        {tpl.bodyText}
                      </p>
                    </td>

                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          tpl.category === "UTILITY"
                            ? "bg-blue-100 text-blue-700"
                            : tpl.category === "AUTHENTICATION"
                            ? "bg-purple-100 text-purple-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {tpl.category || "MARKETING"}
                      </span>
                    </td>

                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${getStatusBadgeClass(
                          tpl.status
                        )}`}
                      >
                        ● {tpl.status || "PENDING"}
                      </span>
                    </td>

                    <td className="p-4 font-mono text-[11px] text-gray-500 whitespace-nowrap">
                      {new Date(tpl.createdAt).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>

                    <td className="p-4 text-center">
                      <button
                        type="button"
                        onClick={() => setPayloadTemplate(tpl)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] border cursor-pointer"
                      >
                        {"{ }"} View
                      </button>
                    </td>

                    <td className="p-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSyncSingle(tpl)}
                          title="Sync Live Status with Meta"
                          className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg border cursor-pointer"
                        >
                          🔄
                        </button>

                        <button
                          type="button"
                          onClick={() => setPreviewTemplate(tpl)}
                          title="Real WhatsApp Customer Preview"
                          className="p-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg border cursor-pointer"
                        >
                          👁️
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            router.push(
                              `/dashboard/campaigns?templateId=${tpl.id}&templateName=${tpl.name}&wabaNumber=${tpl.wabaNumber}`
                            )
                          }
                          title="Use in Campaign"
                          className="p-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg border cursor-pointer"
                        >
                          🚀
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl)}
                          title="Delete Template"
                          className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg border cursor-pointer"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* META TEMPLATE LIBRARY MODAL */}
      {showLibraryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-sans text-xs">
          <div className="bg-white rounded-3xl max-w-5xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">
                  📚 Meta WhatsApp Template Library
                </h3>
                <p className="text-[11px] text-gray-400">
                  Live templates fetched from Meta. Select any template to
                  create in panel with live status.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenTemplateLibrary}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
                >
                  🔄 Refresh Library
                </button>
                <button
                  type="button"
                  onClick={() => setShowLibraryModal(false)}
                  className="text-gray-400 hover:text-gray-700 font-bold text-sm px-2 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Library Filters */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
              <input
                type="text"
                placeholder="Search template name, body, language..."
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                className="border rounded-xl px-3 py-2 bg-gray-50 focus:bg-white focus:outline-none"
              />
              <select
                value={libraryWabaFilter}
                onChange={(e) => setLibraryWabaFilter(e.target.value)}
                className="border rounded-xl px-3 py-2 bg-gray-50 font-medium text-gray-700"
              >
                <option value="ALL">All WABA Numbers</option>
                {wabaAccounts.map((acc) => (
                  <option key={acc.id} value={acc.wabaId}>
                    {acc.displayPhone} ({acc.displayName})
                  </option>
                ))}
              </select>
              <select
                value={libraryCategoryFilter}
                onChange={(e) => setLibraryCategoryFilter(e.target.value)}
                className="border rounded-xl px-3 py-2 bg-gray-50 font-medium text-gray-700"
              >
                <option value="ALL">All Categories</option>
                <option value="MARKETING">MARKETING</option>
                <option value="UTILITY">UTILITY</option>
                <option value="AUTHENTICATION">AUTHENTICATION</option>
              </select>
              <select
                value={libraryStatusFilter}
                onChange={(e) => setLibraryStatusFilter(e.target.value)}
                className="border rounded-xl px-3 py-2 bg-gray-50 font-medium text-gray-700"
              >
                <option value="ALL">All Meta Statuses</option>
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>

            {/* Library Cards Grid */}
            <div className="overflow-y-auto flex-1 pr-1 space-y-3">
              {libraryLoading ? (
                <div className="p-12 text-center text-gray-400 font-medium">
                  Fetching templates from Meta Graph API...
                </div>
              ) : filteredLibraryTemplates.length === 0 ? (
                <div className="p-12 text-center text-gray-400 font-medium">
                  No Meta templates found in library for selected filters.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredLibraryTemplates.map((libTpl) => {
                    const rowKey = `${libTpl.wabaId}_${
                      libTpl.metaTemplateId || libTpl.name
                    }_${libTpl.language}`;
                    const isCreating = creatingLibraryKey === rowKey;

                    return (
                      <div
                        key={rowKey}
                        className="border rounded-2xl p-4 bg-slate-50/70 hover:bg-white hover:border-indigo-300 transition flex flex-col justify-between space-y-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-900 text-sm font-mono">
                                {libTpl.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Lang:{" "}
                                <span className="font-semibold">
                                  {libTpl.language || "en_US"}
                                </span>{" "}
                                • 📱{" "}
                                <span className="font-mono">
                                  {libTpl.wabaNumber || "N/A"}
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(
                                  libTpl.status
                                )}`}
                              >
                                ● {libTpl.status || "PENDING"}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
                                {libTpl.category || "MARKETING"}
                              </span>
                            </div>
                          </div>

                          {libTpl.headerText && (
                            <div className="font-bold text-slate-800 text-[11px] bg-white px-2.5 py-1.5 rounded-lg border">
                              Header: {libTpl.headerText}
                            </div>
                          )}

                          <div className="bg-white p-3 rounded-xl border text-slate-700 whitespace-pre-wrap leading-relaxed text-[11px]">
                            {libTpl.bodyText || "[Media / Structure Template]"}
                          </div>

                          {libTpl.footerText && (
                            <div className="text-[10px] text-slate-500">
                              Footer: {libTpl.footerText}
                            </div>
                          )}

                          {Array.isArray(libTpl.buttons) &&
                            libTpl.buttons.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {libTpl.buttons.map((b: any, idx: number) => (
                                  <span
                                    key={idx}
                                    className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-[10px] font-semibold"
                                  >
                                    {b.text || b.type}
                                  </span>
                                ))}
                              </div>
                            )}
                        </div>

                        <div className="flex justify-end pt-2 border-t">
                          <button
                            type="button"
                            disabled={isCreating}
                            onClick={() => handleSelectAndCreateInPanel(libTpl)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer shadow-xs disabled:opacity-50"
                          >
                            {isCreating
                              ? "Creating in Panel..."
                              : "✓ Select & Create in Panel"}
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
      )}

      {/* REAL WHATSAPP CUSTOMER PREVIEW MODAL */}
      {previewTemplate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#efeae2] rounded-3xl max-w-sm w-full p-5 shadow-2xl space-y-4 border-4 border-slate-700">
            <div className="flex justify-between items-center border-b border-gray-300 pb-2">
              <span className="font-bold text-gray-700 text-xs">
                WhatsApp Customer Preview
              </span>
              <button
                onClick={() => setPreviewTemplate(null)}
                className="font-bold text-gray-600 text-sm"
              >
                ✕
              </button>
            </div>
            <div className="bg-white p-3.5 rounded-2xl rounded-tl-none shadow-sm space-y-2 max-w-[280px] text-xs">
              <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                {previewTemplate.bodyText}
              </p>
              <div className="text-right text-[9px] text-gray-400">
                12:45 PM ✓✓
              </div>
            </div>
            <div className="text-center text-[10px] text-gray-500">
              Template:{" "}
              <span className="font-bold text-emerald-700">
                {previewTemplate.name}
              </span>{" "}
              • Status:{" "}
              <span className="font-bold">{previewTemplate.status}</span>
            </div>
          </div>
        </div>
      )}

      {/* API PAYLOAD MODAL */}
      {payloadTemplate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-bold text-gray-800 text-sm">
                API Send Payload ({payloadTemplate.name})
              </h3>
              <button
                onClick={() => setPayloadTemplate(null)}
                className="font-bold text-gray-500"
              >
                ✕
              </button>
            </div>
            <pre className="bg-slate-900 text-emerald-400 p-4 rounded-xl overflow-x-auto text-[11px] font-mono">
              {JSON.stringify(
                {
                  messaging_product: "whatsapp",
                  to: "919876543210",
                  type: "template",
                  template: {
                    name: payloadTemplate.name,
                    language: { code: payloadTemplate.language || "en_US" },
                    components: payloadTemplate.components || [],
                  },
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}