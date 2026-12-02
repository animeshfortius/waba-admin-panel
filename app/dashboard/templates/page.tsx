"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAgentPermittedChannels } from "@/lib/agentChannelFilter";

interface PreApprovedLibraryTemplate {
  id: string;
  name: string;
  title: string;
  category: "UTILITY" | "AUTHENTICATION";
  language: string;
  headerType?: "NONE" | "TEXT";
  headerText?: string | null;
  bodyText: string;
  footerText?: string | null;
  variableSamples?: string[];
  buttons?: any[];
}

const PRE_APPROVED_LIBRARY_TEMPLATES: PreApprovedLibraryTemplate[] = [
  {
    id: "pre_auth_1",
    name: "verification_code_auth",
    title: "Verification Code",
    category: "AUTHENTICATION",
    language: "en_US",
    bodyText: "{{1}} is your verification code.",
    footerText: "This code expires in 10 minutes.",
    variableSamples: ["482910"],
    buttons: [{ type: "COPY_CODE", text: "Copy code", value: "482910" }],
  },
  {
    id: "pre_auth_2",
    name: "login_verification_auth",
    title: "Account Sign-In Code",
    category: "AUTHENTICATION",
    language: "en_US",
    bodyText: "Your verification code is {{1}}. Do not share this code with anyone.",
    footerText: "For your account security",
    variableSamples: ["739104"],
    buttons: [{ type: "COPY_CODE", text: "Copy code", value: "739104" }],
  },
  {
    id: "pre_util_1",
    name: "order_confirmation_util",
    title: "Order Confirmation",
    category: "UTILITY",
    language: "en_US",
    headerType: "TEXT",
    headerText: "Order Confirmed",
    bodyText: "Hi {{1}}, your order #{{2}} has been confirmed. Total: {{3}}.",
    footerText: "Thank you for choosing us",
    variableSamples: ["Customer", "ORD-1024", "₹1,499"],
    buttons: [{ type: "QUICK_REPLY", text: "View Details" }],
  },
  {
    id: "pre_util_2",
    name: "order_shipped_util",
    title: "Order Shipped",
    category: "UTILITY",
    language: "en_US",
    headerType: "TEXT",
    headerText: "Order Dispatched",
    bodyText: "Hi {{1}}, your order #{{2}} has been shipped and will arrive by {{3}}.",
    footerText: "Delivery status update",
    variableSamples: ["Customer", "ORD-1024", "Tomorrow"],
    buttons: [{ type: "QUICK_REPLY", text: "Track Shipment" }],
  },
  {
    id: "pre_util_3",
    name: "payment_confirmation_util",
    title: "Payment Received",
    category: "UTILITY",
    language: "en_US",
    headerType: "TEXT",
    headerText: "Payment Receipt",
    bodyText: "Hi {{1}}, we received your payment of {{2}} for reference {{3}}.",
    footerText: "Billing update",
    variableSamples: ["Customer", "₹2,500", "TXN-5591"],
    buttons: [{ type: "QUICK_REPLY", text: "Support" }],
  },
  {
    id: "pre_util_4",
    name: "appointment_reminder_util",
    title: "Appointment Reminder",
    category: "UTILITY",
    language: "en_US",
    headerType: "TEXT",
    headerText: "Appointment Reminder",
    bodyText: "Hi {{1}}, reminder for your appointment on {{2}} at {{3}}.",
    footerText: "Scheduled notification",
    variableSamples: ["Customer", "15 Dec 2026", "11:30 AM"],
    buttons: [
      { type: "QUICK_REPLY", text: "Confirm" },
      { type: "QUICK_REPLY", text: "Reschedule" },
    ],
  },
];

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

  // Pre-Approved Template Library Modal States
  const [showLibraryModal, setShowLibraryModal] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");
  const [libraryCategory, setLibraryCategory] = useState<"ALL" | "UTILITY" | "AUTHENTICATION">("ALL");
  const [selectedWabaForLibrary, setSelectedWabaForLibrary] = useState("");
  const [creatingFromLibraryId, setCreatingFromLibraryId] = useState<string | null>(null);

  // Modals
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [payloadTemplate, setPayloadTemplate] = useState<any>(null);

  useEffect(() => {
    const storedUserId = localStorage.getItem("userId") || "";
    if (storedUserId) {
      setUserId(storedUserId);
      loadData(storedUserId);
    } else {
      fetch("/api/admin/me")
        .then((res) => res.json())
        .then((data) => {
          if (data?.user?.id) {
            setUserId(data.user.id);
            loadData(data.user.id);
          } else {
            setLoading(false);
          }
        })
        .catch(() => setLoading(false));
    }
  }, []);

  const loadData = async (uid: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/templates?userId=${uid}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const permittedAccounts = getAgentPermittedChannels(data.wabaAccounts || []);
        const permittedWabaIds = permittedAccounts.map((a: any) => a.wabaId);
        const permittedPhones = permittedAccounts.map((a: any) => a.displayPhone);

        const dbTemplates = (data.templates || []).filter(
          (t: any) => permittedWabaIds.includes(t.wabaId) || permittedPhones.includes(t.wabaNumber)
        );

        setTemplates(dbTemplates);
        setWabaAccounts(permittedAccounts);
        if (permittedAccounts.length > 0) {
          setSelectedWabaForLibrary((prev) => prev || permittedAccounts[0].wabaId);
        }
      }
    } catch (err) {
      console.error("Failed to load templates:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Select Pre-Approved Template & Create in Panel with Live Status
  const handleSelectLibraryTemplate = async (libTpl: PreApprovedLibraryTemplate) => {
    const chosenWaba = selectedWabaForLibrary || wabaAccounts[0]?.wabaId || "";
    if (!chosenWaba) {
      alert("❌ Please select an onboarded WABA account first.");
      return;
    }

    setCreatingFromLibraryId(libTpl.id);
    try {
      const res = await fetch("/api/templates/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_FROM_LIBRARY",
          userId,
          wabaId: chosenWaba,
          template: libTpl,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(
          `✅ "${data.template?.name || libTpl.name}" created in panel! Live Status: ${
            data.template?.status || "PENDING"
          }`
        );
        await loadData(userId, true);
        setShowLibraryModal(false);
      } else {
        alert("❌ Error: " + (data.error || "Failed to create template"));
      }
    } catch {
      alert("Network error creating template from library.");
    } finally {
      setCreatingFromLibraryId(null);
    }
  };

  // Retrieve Meta Templates
  const handleRetrieveMetaTemplates = async () => {
    setSyncingAll(true);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RETRIEVE_ALL", userId, wabaId: wabaAccounts[0]?.wabaId || "DEFAULT" }),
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

  // Sync Single Template Status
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
        alert(`✅ Synced! Status: ${data.template.status} | Category: ${data.template.category}`);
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
      const res = await fetch(`/api/templates/manage?templateId=${tpl.id}&userId=${userId}`, {
        method: "DELETE",
      });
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

  const filteredTemplates = templates.filter((t) => {
    const matchesSearch =
      t.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.bodyText?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.wabaNumber?.includes(searchQuery);
    const matchesWaba = selectedWabaFilter === "ALL" || t.wabaId === selectedWabaFilter;
    const matchesStatus = statusFilter === "ALL" || t.status === statusFilter;
    const matchesCategory = categoryFilter === "ALL" || t.category === categoryFilter;
    return matchesSearch && matchesWaba && matchesStatus && matchesCategory;
  });

  const filteredLibraryTemplates = PRE_APPROVED_LIBRARY_TEMPLATES.filter((item) => {
    const matchesCat = libraryCategory === "ALL" || item.category === libraryCategory;
    const q = librarySearch.trim().toLowerCase();
    const matchesQ =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.bodyText.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  return (
    <div className="w-full p-6 space-y-6 text-xs font-sans bg-gray-50/50 min-h-screen">
      {/* Top Header - Full Width */}
      <div className="bg-white p-5 rounded-2xl border shadow-sm flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="text-gray-400 text-[11px]">Dashboard › WhatsApp Templates</div>
          <h1 className="text-xl font-bold text-gray-800">Manage WhatsApp Templates</h1>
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
            onClick={() => setShowLibraryModal(true)}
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
          <span className="text-gray-400 whitespace-nowrap font-semibold">{filteredTemplates.length} records</span>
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
                  <td colSpan={8} className="p-12 text-center text-gray-400 font-medium">
                    Loading templates...
                  </td>
                </tr>
              ) : filteredTemplates.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-gray-400 font-medium">
                    No templates found. Click &ldquo;Retrieve Meta Templates&rdquo; to sync or &ldquo;Template Library&rdquo; to add pre-approved Utility &amp; Authentication templates.
                  </td>
                </tr>
              ) : (
                filteredTemplates.map((tpl) => (
                  <tr key={tpl.id} className="hover:bg-gray-50/80 transition align-top">
                    <td className="p-4 space-y-1">
                      <div className="font-bold text-gray-900 text-xs">{tpl.name}</div>
                      <div className="text-[11px] text-gray-500">Lang: <span className="font-semibold">{tpl.language || "en_US"}</span></div>
                    </td>

                    <td className="p-4 space-y-1 font-mono text-[11px]">
                      <div className="font-bold text-emerald-700">📱 {tpl.wabaNumber || "N/A"}</div>
                      <div className="text-gray-400">ID: {tpl.wabaId || "N/A"}</div>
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
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                          tpl.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-700"
                            : tpl.status === "REJECTED"
                            ? "bg-rose-100 text-rose-700"
                            : tpl.status === "IN_REVIEW"
                            ? "bg-blue-100 text-blue-700 animate-pulse"
                            : "bg-yellow-100 text-yellow-700"
                        }`}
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
                          title="Sync Status with Meta"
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

      {/* PRE-APPROVED TEMPLATE LIBRARY MODAL (UTILITY & AUTHENTICATION) */}
      {showLibraryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-sans text-xs">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">
                  📚 Pre-Approved Template Library (Utility &amp; Authentication)
                </h3>
                <p className="text-[11px] text-gray-400">
                  Select a template to create in your panel and show in Manage Template with live status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLibraryModal(false)}
                className="text-gray-400 hover:text-gray-700 font-bold text-sm px-2 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Category Tabs + WABA Account + Search */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 items-center">
              <div className="flex rounded-xl border bg-slate-50 p-1 gap-1">
                {(["ALL", "UTILITY", "AUTHENTICATION"] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLibraryCategory(cat)}
                    className={`flex-1 py-1.5 rounded-lg font-bold text-[10px] cursor-pointer transition ${
                      libraryCategory === cat
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:bg-white"
                    }`}
                  >
                    {cat === "ALL" ? "All" : cat === "UTILITY" ? "Utility" : "Auth"}
                  </button>
                ))}
              </div>

              <select
                value={selectedWabaForLibrary}
                onChange={(e) => setSelectedWabaForLibrary(e.target.value)}
                className="border rounded-xl px-3 py-2 bg-gray-50 font-mono text-gray-800 font-semibold"
              >
                {wabaAccounts.length === 0 ? (
                  <option value="">No WABA Accounts</option>
                ) : (
                  wabaAccounts.map((acc) => (
                    <option key={acc.id} value={acc.wabaId}>
                      {acc.displayPhone} ({acc.displayName || "WABA"})
                    </option>
                  ))
                )}
              </select>

              <div className="md:col-span-2">
                <input
                  type="text"
                  placeholder="Search utility / authentication templates..."
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  className="w-full border rounded-xl px-3 py-2 bg-gray-50 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Library Cards */}
            <div className="overflow-y-auto flex-1 pr-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredLibraryTemplates.map((libTpl) => {
                  const isCreating = creatingFromLibraryId === libTpl.id;
                  return (
                    <div
                      key={libTpl.id}
                      className="border rounded-2xl p-4 bg-slate-50/70 hover:bg-white hover:border-indigo-300 transition flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{libTpl.title}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {libTpl.name} • {libTpl.language}
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              libTpl.category === "AUTHENTICATION"
                                ? "bg-purple-100 text-purple-700"
                                : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {libTpl.category}
                          </span>
                        </div>

                        {libTpl.headerText && (
                          <div className="font-bold text-slate-800 text-[11px] bg-white px-2.5 py-1.5 rounded-lg border">
                            Header: {libTpl.headerText}
                          </div>
                        )}

                        <div className="bg-white p-3 rounded-xl border text-slate-700 whitespace-pre-wrap leading-relaxed text-[11px]">
                          {libTpl.bodyText}
                        </div>

                        {libTpl.footerText && (
                          <div className="text-[10px] text-slate-500">
                            Footer: {libTpl.footerText}
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end pt-2 border-t">
                        <button
                          type="button"
                          disabled={isCreating}
                          onClick={() => handleSelectLibraryTemplate(libTpl)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer shadow-xs disabled:opacity-50"
                        >
                          {isCreating ? "Creating..." : "✓ Select & Create in Panel"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REAL WHATSAPP CUSTOMER PREVIEW MODAL */}
      {previewTemplate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#efeae2] rounded-3xl max-w-sm w-full p-5 shadow-2xl space-y-4 border-4 border-slate-700">
            <div className="flex justify-between items-center border-b border-gray-300 pb-2">
              <span className="font-bold text-gray-700 text-xs">WhatsApp Customer Preview</span>
              <button onClick={() => setPreviewTemplate(null)} className="font-bold text-gray-600 text-sm">✕</button>
            </div>
            <div className="bg-white p-3.5 rounded-2xl rounded-tl-none shadow-sm space-y-2 max-w-[280px] text-xs">
              <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">{previewTemplate.bodyText}</p>
              <div className="text-right text-[9px] text-gray-400">12:45 PM ✓✓</div>
            </div>
            <div className="text-center text-[10px] text-gray-500">
              Template: <span className="font-bold text-emerald-700">{previewTemplate.name}</span>
            </div>
          </div>
        </div>
      )}

      {/* API PAYLOAD MODAL */}
      {payloadTemplate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-bold text-gray-800 text-sm">API Send Payload ({payloadTemplate.name})</h3>
              <button onClick={() => setPayloadTemplate(null)} className="font-bold text-gray-500">✕</button>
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