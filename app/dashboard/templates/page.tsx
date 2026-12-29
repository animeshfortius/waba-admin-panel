"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAgentPermittedChannels } from "@/lib/agentChannelFilter";

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const HEADING_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

interface LibraryTemplateEntry {
  id: string;
  name: string;
  title: string;
  category: "UTILITY" | "AUTHENTICATION";
  industry: string;
  language: string;
  headerType: "NONE" | "TEXT";
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  variableSamples: string[];
  buttons: any[];
}

const UTILITY_BLUEPRINTS: Array<{
  slug: string;
  title: string;
  industry: string;
  headerText: string;
  bodyText: string;
  footerText: string;
  samples: string[];
  buttonText: string;
}> = [
  {
    slug: "account_setup_confirm",
    title: "Finalize account set-up",
    industry: "Account updates",
    headerText: "Account Setup",
    bodyText:
      "Hi {{1}}, your new account has been created successfully. Please verify {{2}} to complete your profile.",
    footerText: "Account security update",
    samples: ["User", "email/phone"],
    buttonText: "Verify account",
  },
  {
    slug: "address_update_alert",
    title: "Address update",
    industry: "Account updates",
    headerText: "Address Updated",
    bodyText:
      "Hi {{1}}, your delivery address has been successfully updated to {{2}}. Contact {{3}} for any queries.",
    footerText: "Profile notification",
    samples: ["User", "Saved Address", "Support"],
    buttonText: "View details",
  },
  {
    slug: "order_confirmed_notice",
    title: "Order confirmed",
    industry: "E-commerce",
    headerText: "Order Confirmed",
    bodyText:
      "Hi {{1}}, your order #{{2}} has been confirmed. Expected delivery by {{3}}.",
    footerText: "Thank you for your order",
    samples: ["Customer", "ORD-1042", "Tomorrow"],
    buttonText: "Manage order",
  },
  {
    slug: "order_delivered_update",
    title: "Order delivered",
    industry: "E-commerce",
    headerText: "Order Delivered",
    bodyText:
      "Hi {{1}}, your order #{{2}} was delivered successfully. Need help or return? Tap below.",
    footerText: "Delivery confirmation",
    samples: ["Customer", "ORD-1042"],
    buttonText: "View order",
  },
  {
    slug: "order_out_for_delivery",
    title: "Order out for delivery",
    industry: "E-commerce",
    headerText: "Out For Delivery",
    bodyText:
      "Hi {{1}}, your order #{{2}} is out for delivery today with {{3}}.",
    footerText: "Keep phone reachable",
    samples: ["Customer", "ORD-1042", "Courier Partner"],
    buttonText: "Track order",
  },
  {
    slug: "delivery_attempt_failed",
    title: "Delivery attempt update",
    industry: "E-commerce",
    headerText: "Delivery Update",
    bodyText:
      "We were unable to deliver order #{{1}} today. Please visit {{2}} to reschedule another delivery attempt.",
    footerText: "Shipment alert",
    samples: ["ORD-1042", "Reschedule Link"],
    buttonText: "Reschedule",
  },
  {
    slug: "appointment_booked_alert",
    title: "Your appointment is booked",
    industry: "Customer feedback",
    headerText: "Appointment Booked",
    bodyText:
      "Hello {{1}}, your appointment for {{2}} on {{3}} at {{4}} is confirmed.",
    footerText: "Appointment notification",
    samples: ["Customer", "Consultation", "15 Dec", "11:00 AM"],
    buttonText: "View details",
  },
  {
    slug: "appointment_reminder_msg",
    title: "Upcoming appointment reminder",
    industry: "Customer feedback",
    headerText: "Appointment Reminder",
    bodyText:
      "Hi {{1}}, this is a reminder about your upcoming appointment on {{2}} at {{3}}.",
    footerText: "Please arrive on time",
    samples: ["Customer", "15 Dec", "11:00 AM"],
    buttonText: "Confirm",
  },
  {
    slug: "technician_visit_schedule",
    title: "Technician visit scheduled",
    industry: "Telecommunication",
    headerText: "Technician Visit",
    bodyText:
      "Hi {{1}}, we have scheduled a technician visit for {{2}} on {{3}} between {{4}}.",
    footerText: "Service visit update",
    samples: ["Customer", "Connection", "15 Dec", "10 AM - 1 PM"],
    buttonText: "Confirm",
  },
  {
    slug: "payment_due_reminder",
    title: "Upcoming automatic payment",
    industry: "Financial services",
    headerText: "Payment Reminder",
    bodyText:
      "Hi {{1}}, your payment of {{2}} for account {{3}} is scheduled on {{4}}.",
    footerText: "Billing notification",
    samples: ["Customer", "₹1,299", "ACCT-882", "20 Dec"],
    buttonText: "View details",
  },
  {
    slug: "suspicious_txn_alert",
    title: "Suspicious transaction alert",
    industry: "Financial services",
    headerText: "Security Alert",
    bodyText:
      "Hello {{1}}, we noticed a transaction of {{2}} on {{3}}. Please verify if this was you.",
    footerText: "Security notification",
    samples: ["Customer", "₹4,500", "Card ending 4410"],
    buttonText: "Verify activity",
  },
  {
    slug: "low_balance_alert",
    title: "Low balance notification",
    industry: "Telecommunication",
    headerText: "Balance Alert",
    bodyText:
      "Hi {{1}}, your current balance for {{2}} is {{3}}. Recharge to avoid service interruption.",
    footerText: "Account balance notice",
    samples: ["Customer", "Service ID", "Low"],
    buttonText: "Recharge now",
  },
  {
    slug: "service_ticket_update",
    title: "Service request status",
    industry: "Account updates",
    headerText: "Service Update",
    bodyText:
      "Hi {{1}}, your service request #{{2}} status is now {{3}}.",
    footerText: "Support update",
    samples: ["Customer", "SR-901", "In Progress"],
    buttonText: "Check status",
  },
  {
    slug: "feedback_request_msg",
    title: "Rate your experience",
    industry: "Customer feedback",
    headerText: "Feedback Request",
    bodyText:
      "Hi {{1}}, thank you for your recent interaction on {{2}}. Share your feedback via {{3}}.",
    footerText: "We value your feedback",
    samples: ["Customer", "Support", "Feedback Form"],
    buttonText: "Share feedback",
  },
  {
    slug: "invoice_receipt_notice",
    title: "Payment receipt",
    industry: "Financial services",
    headerText: "Payment Receipt",
    bodyText:
      "Hi {{1}}, we have received your payment of {{2}} for invoice #{{3}}.",
    footerText: "Payment confirmation",
    samples: ["Customer", "₹2,400", "INV-309"],
    buttonText: "View receipt",
  },
  {
    slug: "event_pass_confirmation",
    title: "Event registration confirmed",
    industry: "Account updates",
    headerText: "Registration Confirmed",
    bodyText:
      "Hi {{1}}, your registration for {{2}} on {{3}} is confirmed. Pass ID: {{4}}.",
    footerText: "Event update",
    samples: ["Attendee", "Webinar", "18 Dec", "PASS-77"],
    buttonText: "View pass",
  },
];

const AUTH_BLUEPRINTS: Array<{
  slug: string;
  title: string;
  bodyText: string;
  footerText: string;
  sampleCode: string;
}> = [
  {
    slug: "verification_code",
    title: "Verification code",
    bodyText: "{{1}} is your verification code.",
    footerText: "This code expires in 10 minutes.",
    sampleCode: "482910",
  },
  {
    slug: "login_verification_code",
    title: "Login verification code",
    bodyText:
      "Your verification code is {{1}}. For your security, do not share this code.",
    footerText: "Automated security message",
    sampleCode: "914720",
  },
  {
    slug: "password_reset_code",
    title: "Password reset code",
    bodyText: "{{1}} is your password reset verification code.",
    footerText: "Valid for 10 minutes only.",
    sampleCode: "605812",
  },
  {
    slug: "transaction_auth_code",
    title: "Transaction verification code",
    bodyText: "Use verification code {{1}} to authorize your request.",
    footerText: "Do not share this code with anyone.",
    sampleCode: "338194",
  },
];

function buildMetaLibraryCatalog(): LibraryTemplateEntry[] {
  const items: LibraryTemplateEntry[] = [];

  for (let i = 0; i < 160; i++) {
    const bp = UTILITY_BLUEPRINTS[i % UTILITY_BLUEPRINTS.length];
    const indexNum = i + 1;
    items.push({
      id: `meta_util_${indexNum}`,
      name: `${bp.slug}_${indexNum}`,
      title: indexNum <= UTILITY_BLUEPRINTS.length ? bp.title : `${bp.title} #${indexNum}`,
      category: "UTILITY",
      industry: bp.industry,
      language: "en_US",
      headerType: "TEXT",
      headerText: bp.headerText,
      bodyText: bp.bodyText,
      footerText: bp.footerText,
      variableSamples: bp.samples,
      buttons: [{ type: "QUICK_REPLY", text: bp.buttonText }],
    });
  }

  for (let j = 0; j < 20; j++) {
    const bp = AUTH_BLUEPRINTS[j % AUTH_BLUEPRINTS.length];
    const indexNum = j + 1;
    items.push({
      id: `meta_auth_${indexNum}`,
      name: `${bp.slug}_auth_${indexNum}`,
      title: indexNum <= AUTH_BLUEPRINTS.length ? bp.title : `${bp.title} #${indexNum}`,
      category: "AUTHENTICATION",
      industry: "Account updates",
      language: "en_US",
      headerType: "NONE",
      headerText: null,
      bodyText: bp.bodyText,
      footerText: bp.footerText,
      variableSamples: [bp.sampleCode],
      buttons: [{ type: "COPY_CODE", text: "Copy code", value: bp.sampleCode }],
    });
  }

  return items;
}

export default function ManageTemplatesPage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [templates, setTemplates] = useState<any[]>([]);
  const [wabaAccounts, setWabaAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWabaFilter, setSelectedWabaFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [pageSize, setPageSize] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [showLibraryModal, setShowLibraryModal] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");
  const [libraryCategory, setLibraryCategory] = useState<"ALL" | "UTILITY" | "AUTHENTICATION">(
    "ALL"
  );
  const [selectedWabaForLibrary, setSelectedWabaForLibrary] = useState("");
  const [creatingFromLibraryId, setCreatingFromLibraryId] = useState<string | null>(null);

  const [customizingTemplate, setCustomizingTemplate] = useState<LibraryTemplateEntry | null>(null);
  const [customName, setCustomName] = useState("");
  const [customLanguage, setCustomLanguage] = useState("en_US");
  const [customWabaId, setCustomWabaId] = useState("");
  const [customHeaderText, setCustomHeaderText] = useState("");
  const [customBodyText, setCustomBodyText] = useState("");
  const [customFooterText, setCustomFooterText] = useState("");
  const [customSamplesText, setCustomSamplesText] = useState("");
  const [customButtonText, setCustomButtonText] = useState("");
  const [savingCustomized, setSavingCustomized] = useState(false);

  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [payloadTemplate, setPayloadTemplate] = useState<any>(null);

  const fullLibraryCatalog = useMemo(() => buildMetaLibraryCatalog(), []);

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
          (t: any) =>
            permittedWabaIds.includes(t.wabaId) || permittedPhones.includes(t.wabaNumber)
        );

        setTemplates(dbTemplates);
        setWabaAccounts(permittedAccounts);
        if (permittedAccounts.length > 0) {
          setSelectedWabaForLibrary((prev) => prev || permittedAccounts[0].wabaId);
          setCustomWabaId((prev) => prev || permittedAccounts[0].wabaId);
        }
      }
    } catch (err) {
      console.error("Failed to load templates:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleOpenCustomizeModal = (libTpl: LibraryTemplateEntry) => {
    setCustomizingTemplate(libTpl);
    setCustomName(`${libTpl.name}_custom`);
    setCustomLanguage(libTpl.language || "en_US");
    setCustomWabaId(selectedWabaForLibrary || wabaAccounts[0]?.wabaId || "");
    setCustomHeaderText(libTpl.headerText || "");
    setCustomBodyText(libTpl.bodyText || "");
    setCustomFooterText(libTpl.footerText || "");
    setCustomSamplesText((libTpl.variableSamples || []).join(", "));
    setCustomButtonText(libTpl.buttons?.[0]?.text || "");
  };

  const handleSaveCustomizedLibraryTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customizingTemplate) return;
    const chosenWaba = customWabaId || selectedWabaForLibrary || wabaAccounts[0]?.wabaId || "";
    if (!chosenWaba) {
      alert("❌ Please select an onboarded WABA account first.");
      return;
    }

    const parsedSamples = customSamplesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const updatedButtons =
      customizingTemplate.buttons && customizingTemplate.buttons.length > 0
        ? customizingTemplate.buttons.map((b: any, idx: number) =>
            idx === 0 && customButtonText.trim()
              ? { ...b, text: customButtonText.trim() }
              : b
          )
        : customButtonText.trim()
        ? [{ type: "QUICK_REPLY", text: customButtonText.trim() }]
        : [];

    setSavingCustomized(true);
    try {
      const res = await fetch("/api/templates/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_FROM_LIBRARY",
          userId,
          wabaId: chosenWaba,
          template: customizingTemplate,
          customName: customName.trim(),
          customLanguage: customLanguage.trim() || "en_US",
          customHeaderType: customHeaderText.trim() ? "TEXT" : "NONE",
          customHeaderText: customHeaderText.trim(),
          customBodyText,
          customFooterText: customFooterText.trim(),
          customVariableSamples: parsedSamples,
          customButtons: updatedButtons,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(
          `✅ "${data.template?.name || customName}" created in panel! Live Status: ${
            data.template?.status || "PENDING"
          }`
        );
        await loadData(userId, true);
        setCustomizingTemplate(null);
        setShowLibraryModal(false);
      } else {
        alert("❌ Error: " + (data.error || "Failed to create customized template"));
      }
    } catch {
      alert("Network error creating customized template.");
    } finally {
      setSavingCustomized(false);
    }
  };

  const handleQuickCreateLibraryTemplate = async (libTpl: LibraryTemplateEntry) => {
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
        alert("✅ " + (data.message || "Templates retrieved from Meta."));
        loadData(userId, true);
      } else {
        alert("❌ Error: " + (data.error || "Failed to retrieve"));
      }
    } catch {
      alert("Network error syncing templates.");
    } finally {
      setSyncingAll(false);
    }
  };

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
          `✅ Synced! Status: ${data.template.status} | Category: ${data.template.category}`
        );
        loadData(userId, true);
      } else {
        alert("❌ Sync Error: " + data.error);
      }
    } catch {
      alert("Network error syncing template.");
    }
  };

  const handleDeleteTemplate = async (tpl: any) => {
    if (!confirm(`Delete template "${tpl.name}" permanently from panel and Meta?`)) return;
    try {
      const params = new URLSearchParams({
        templateId: String(tpl.id || ""),
        userId: String(userId || ""),
        wabaId: String(tpl.wabaId || ""),
        name: String(tpl.name || ""),
        metaTemplateId: String(tpl.metaTemplateId || ""),
        deleteFromMeta: "true",
      });

      const res = await fetch(`/api/templates/manage?${params.toString()}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: tpl.id,
          userId,
          wabaId: tpl.wabaId,
          name: tpl.name,
          metaTemplateId: tpl.metaTemplateId,
          deleteFromMeta: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTemplates((prev) => prev.filter((item) => item.id !== tpl.id));
        alert(
          "🗑️ " + (data.message || `Template "${tpl.name}" deleted from panel and Meta.`)
        );
        await loadData(userId, true);
      } else {
        alert("❌ Error: " + (data.error || data.message || "Failed to delete template"));
      }
    } catch {
      alert("Network error deleting template.");
    }
  };

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const matchesSearch =
        t.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.bodyText?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.wabaNumber?.includes(searchQuery);
      const matchesWaba = selectedWabaFilter === "ALL" || t.wabaId === selectedWabaFilter;
      const matchesStatus = statusFilter === "ALL" || t.status === statusFilter;
      const matchesCategory = categoryFilter === "ALL" || t.category === categoryFilter;
      return matchesSearch && matchesWaba && matchesStatus && matchesCategory;
    });
  }, [templates, searchQuery, selectedWabaFilter, statusFilter, categoryFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedWabaFilter, statusFilter, categoryFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredTemplates.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const paginatedTemplates = filteredTemplates.slice(startIndex, startIndex + pageSize);

  const filteredLibraryTemplates = fullLibraryCatalog.filter((item) => {
    const matchesCat = libraryCategory === "ALL" || item.category === libraryCategory;
    const q = librarySearch.trim().toLowerCase();
    const matchesQ =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.bodyText.toLowerCase().includes(q) ||
      item.industry.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  return (
    <div
      className="w-full p-6 space-y-6 text-xs bg-[#f3f7f5] min-h-screen text-slate-900"
      style={HEADING_FONT}
    >
      {/* Top Header */}
      <div
        className={`${CARD_CLASS} p-5 flex flex-wrap justify-between items-center gap-4 relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="text-slate-500 text-[11px] font-medium">
            Dashboard › WhatsApp Templates
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Manage WhatsApp Templates
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard/templates/create"
            className="bg-[#043629] hover:bg-[#064e3b] text-white font-bold px-4 py-2.5 rounded-xl shadow-xs flex items-center gap-1.5 transition"
          >
            + Create Templates
          </Link>

          <button
            type="button"
            onClick={() => setShowLibraryModal(true)}
            className="bg-emerald-50 hover:bg-emerald-100 text-[#043629] border border-emerald-300 font-bold px-4 py-2.5 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 transition"
          >
            📚 Template Library (180)
          </button>

          <button
            type="button"
            onClick={handleRetrieveMetaTemplates}
            disabled={syncingAll}
            className="bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] border border-slate-200 font-bold px-4 py-2.5 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50 transition"
          >
            {syncingAll ? "⏳ Retrieving..." : "🔄 Retrieve Meta Templates"}
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div
        className={`${CARD_CLASS} p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-center`}
      >
        <div className="md:col-span-2">
          <input
            type="text"
            placeholder="Search by template name, text, or WABA..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
          />
        </div>

        <select
          value={selectedWabaFilter}
          onChange={(e) => setSelectedWabaFilter(e.target.value)}
          className="border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-medium text-slate-700 focus:outline-none focus:border-emerald-600"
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
          className="border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-medium text-slate-700 focus:outline-none focus:border-emerald-600"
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
            className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-medium text-slate-700 focus:outline-none focus:border-emerald-600"
          >
            <option value="ALL">All Status</option>
            <option value="APPROVED">APPROVED</option>
            <option value="PENDING">PENDING</option>
            <option value="IN_REVIEW">IN_REVIEW</option>
            <option value="REJECTED">REJECTED</option>
          </select>
          <span className="text-slate-500 whitespace-nowrap font-semibold tabular-nums">
            {filteredTemplates.length} records
          </span>
        </div>
      </div>

      {/* Full-Width Table */}
      <div className={`${CARD_CLASS} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f3f7f5] text-[#043629] uppercase border-b border-slate-200 font-black text-[10px] tracking-wider">
                <th className="p-4">Name / Lang</th>
                <th className="p-4">WABA Number &amp; ID</th>
                <th className="p-4 max-w-sm">Body Text</th>
                <th className="p-4">Category</th>
                <th className="p-4">Status</th>
                <th className="p-4">Created Date</th>
                <th className="p-4 text-center">API Payload</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-400 font-medium">
                    Loading templates...
                  </td>
                </tr>
              ) : paginatedTemplates.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-400 font-medium">
                    No templates found. Click &ldquo;Retrieve Meta Templates&rdquo; to sync or
                    &ldquo;Template Library&rdquo; to add from 160 Utility &amp; 20 Authentication
                    templates.
                  </td>
                </tr>
              ) : (
                paginatedTemplates.map((tpl) => (
                  <tr key={tpl.id} className="hover:bg-[#f3f7f5]/60 transition align-top">
                    <td className="p-4 space-y-1">
                      <div className="font-bold text-slate-900 text-xs">{tpl.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Lang:{" "}
                        <span className="font-semibold text-slate-700">
                          {tpl.language || "en_US"}
                        </span>
                      </div>
                    </td>

                    <td className="p-4 space-y-1 font-mono text-[11px]">
                      <div className="font-bold text-[#043629]">
                        📱 {tpl.wabaNumber || "N/A"}
                      </div>
                      <div className="text-slate-400">ID: {tpl.wabaId || "N/A"}</div>
                    </td>

                    <td className="p-4 max-w-sm">
                      <p className="text-slate-700 whitespace-pre-wrap leading-relaxed line-clamp-3">
                        {tpl.bodyText}
                      </p>
                    </td>

                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          tpl.category === "UTILITY"
                            ? "bg-emerald-50 text-[#043629] border border-emerald-200"
                            : tpl.category === "AUTHENTICATION"
                            ? "bg-slate-100 text-slate-800 border border-slate-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {tpl.category || "MARKETING"}
                      </span>
                    </td>

                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                          tpl.status === "APPROVED"
                            ? "bg-emerald-100 text-[#043629]"
                            : tpl.status === "REJECTED"
                            ? "bg-rose-100 text-rose-700"
                            : tpl.status === "IN_REVIEW"
                            ? "bg-sky-100 text-sky-800 animate-pulse"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        ● {tpl.status || "PENDING"}
                      </span>
                    </td>

                    <td className="p-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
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
                        className="px-3 py-1.5 bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] rounded-lg font-bold text-[11px] border border-slate-200 cursor-pointer transition"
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
                          className="p-1.5 bg-[#f3f7f5] text-[#043629] hover:bg-emerald-50 rounded-lg border border-slate-200 cursor-pointer transition"
                        >
                          🔄
                        </button>

                        <button
                          type="button"
                          onClick={() => setPreviewTemplate(tpl)}
                          title="Real WhatsApp Customer Preview"
                          className="p-1.5 bg-[#f3f7f5] text-[#043629] hover:bg-emerald-50 rounded-lg border border-slate-200 cursor-pointer transition"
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
                          className="p-1.5 bg-emerald-50 text-[#043629] hover:bg-emerald-100 rounded-lg border border-emerald-200 cursor-pointer transition"
                        >
                          🚀
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl)}
                          title="Delete Template from Panel & Meta"
                          className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg border border-rose-200 cursor-pointer transition"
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

        {/* Pagination Footer */}
        <div className="px-4 py-3 bg-[#f3f7f5]/70 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600 tabular-nums">
          <div className="flex items-center gap-3">
            <span>
              Showing{" "}
              <span className="font-semibold text-slate-900">
                {filteredTemplates.length === 0 ? 0 : startIndex + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-slate-900">
                {Math.min(startIndex + pageSize, filteredTemplates.length)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-900">
                {filteredTemplates.length}
              </span>{" "}
              entries
            </span>

            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Entries per page"
              className="border border-slate-200 rounded-lg px-2.5 py-1 bg-white text-slate-700 font-medium focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
              <option value={200}>200 per page</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="text-slate-700 hover:text-[#043629] font-semibold disabled:text-slate-300 cursor-pointer disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="font-semibold text-slate-900">
              Page {safeCurrentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="text-slate-700 hover:text-[#043629] font-semibold disabled:text-slate-300 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* TEMPLATE LIBRARY MODAL */}
      {showLibraryModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs">
          <div
            className={`${CARD_CLASS} max-w-5xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-slate-950 text-sm">
                  📚 Template Library — Utility (160) &amp; Authentication (20)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Showing {filteredLibraryTemplates.length} templates. Click &ldquo;Customize &amp;
                  Create&rdquo; to edit before creating in panel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLibraryModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm px-2 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 items-center">
              <div className="flex rounded-xl border border-slate-200 bg-[#f3f7f5] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setLibraryCategory("ALL")}
                  className={`flex-1 py-1.5 rounded-lg font-bold text-[10px] cursor-pointer transition ${
                    libraryCategory === "ALL"
                      ? "bg-[#043629] text-white"
                      : "text-slate-700 hover:bg-white"
                  }`}
                >
                  All (180)
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryCategory("UTILITY")}
                  className={`flex-1 py-1.5 rounded-lg font-bold text-[10px] cursor-pointer transition ${
                    libraryCategory === "UTILITY"
                      ? "bg-[#043629] text-white"
                      : "text-slate-700 hover:bg-white"
                  }`}
                >
                  Utility (160)
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryCategory("AUTHENTICATION")}
                  className={`flex-1 py-1.5 rounded-lg font-bold text-[10px] cursor-pointer transition ${
                    libraryCategory === "AUTHENTICATION"
                      ? "bg-[#043629] text-white"
                      : "text-slate-700 hover:bg-white"
                  }`}
                >
                  Auth (20)
                </button>
              </div>

              <select
                value={selectedWabaForLibrary}
                onChange={(e) => setSelectedWabaForLibrary(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-mono text-slate-800 font-semibold"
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
                  placeholder="Search across 160 Utility & 20 Authentication templates..."
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="overflow-y-auto flex-1 pr-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredLibraryTemplates.map((libTpl) => {
                  const isCreating = creatingFromLibraryId === libTpl.id;
                  return (
                    <div
                      key={libTpl.id}
                      className="border border-slate-200 rounded-2xl p-4 bg-[#f3f7f5]/60 hover:bg-white hover:border-emerald-300 transition flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 text-sm">{libTpl.title}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {libTpl.name} • {libTpl.industry}
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              libTpl.category === "AUTHENTICATION"
                                ? "bg-slate-200 text-slate-800"
                                : "bg-emerald-100 text-[#043629]"
                            }`}
                          >
                            {libTpl.category}
                          </span>
                        </div>

                        {libTpl.headerText && (
                          <div className="font-bold text-slate-800 text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                            Header: {libTpl.headerText}
                          </div>
                        )}

                        <div className="bg-white p-3 rounded-xl border border-slate-200 text-slate-700 whitespace-pre-wrap leading-relaxed text-[11px]">
                          {libTpl.bodyText}
                        </div>

                        {libTpl.footerText && (
                          <div className="text-[10px] text-slate-500">
                            Footer: {libTpl.footerText}
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/70">
                        <button
                          type="button"
                          onClick={() => handleOpenCustomizeModal(libTpl)}
                          className="bg-emerald-50 hover:bg-emerald-100 text-[#043629] border border-emerald-300 font-bold px-3.5 py-2 rounded-xl cursor-pointer transition"
                        >
                          ✏️ Customize &amp; Create
                        </button>
                        <button
                          type="button"
                          disabled={isCreating}
                          onClick={() => handleQuickCreateLibraryTemplate(libTpl)}
                          className="bg-[#043629] hover:bg-[#064e3b] text-white font-bold px-3.5 py-2 rounded-xl cursor-pointer shadow-xs disabled:opacity-50 transition"
                        >
                          {isCreating ? "Creating..." : "⚡ Quick Create"}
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

      {/* CUSTOMIZE LIBRARY TEMPLATE MODAL */}
      {customizingTemplate && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center z-[60] p-4 text-xs">
          <form
            onSubmit={handleSaveCustomizedLibraryTemplate}
            className={`${CARD_CLASS} max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-slate-950 text-sm">
                  ✏️ Customize Library Template ({customizingTemplate.category})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Edit details before creating in panel and showing in Manage Template with live
                  status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingTemplate(null)}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm px-2 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  TEMPLATE NAME *
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) =>
                    setCustomName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  LANGUAGE *
                </label>
                <input
                  type="text"
                  value={customLanguage}
                  onChange={(e) => setCustomLanguage(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  WABA ACCOUNT *
                </label>
                <select
                  value={customWabaId}
                  onChange={(e) => setCustomWabaId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] font-mono font-semibold"
                >
                  {wabaAccounts.map((acc) => (
                    <option key={acc.id} value={acc.wabaId}>
                      {acc.displayPhone} ({acc.displayName || "WABA"})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {customizingTemplate.category !== "AUTHENTICATION" && (
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  HEADER TEXT (OPTIONAL)
                </label>
                <input
                  type="text"
                  value={customHeaderText}
                  onChange={(e) => setCustomHeaderText(e.target.value)}
                  placeholder="Optional header text..."
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5]"
                />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                BODY TEXT *
              </label>
              <textarea
                rows={4}
                value={customBodyText}
                onChange={(e) => setCustomBodyText(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-3 bg-[#f3f7f5]"
                required
              />
            </div>

            {customizingTemplate.category !== "AUTHENTICATION" && (
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  VARIABLE SAMPLES (COMMA SEPARATED)
                </label>
                <input
                  type="text"
                  value={customSamplesText}
                  onChange={(e) => setCustomSamplesText(e.target.value)}
                  placeholder="e.g. Rahul, ORD-102, ₹999"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  FOOTER TEXT (OPTIONAL)
                </label>
                <input
                  type="text"
                  value={customFooterText}
                  onChange={(e) => setCustomFooterText(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  BUTTON LABEL (OPTIONAL)
                </label>
                <input
                  type="text"
                  value={customButtonText}
                  onChange={(e) => setCustomButtonText(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCustomizingTemplate(null)}
                className="px-4 py-2.5 bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] border border-slate-200 rounded-xl font-bold cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCustomized}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-bold px-5 py-2.5 rounded-xl cursor-pointer shadow-xs disabled:opacity-50 transition"
              >
                {savingCustomized ? "Creating in Panel..." : "✓ Save & Create in Panel"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* REAL WHATSAPP CUSTOMER PREVIEW MODAL */}
      {previewTemplate && (
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-[#efeae2] rounded-3xl max-w-sm w-full p-5 shadow-2xl space-y-4 border-4 border-slate-800">
            <div className="flex justify-between items-center border-b border-slate-300 pb-2">
              <span className="font-bold text-slate-800 text-xs">
                WhatsApp Customer Preview
              </span>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="font-bold text-slate-600 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="bg-white p-3.5 rounded-2xl rounded-tl-none shadow-xs space-y-2 max-w-[280px] text-xs">
              <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                {previewTemplate.bodyText}
              </p>
              <div className="text-right text-[9px] text-slate-400 tabular-nums">
                12:45 PM ✓✓
              </div>
            </div>
            <div className="text-center text-[10px] text-slate-600">
              Template:{" "}
              <span className="font-bold text-[#043629]">{previewTemplate.name}</span>
            </div>
          </div>
        </div>
      )}

      {/* API PAYLOAD MODAL */}
      {payloadTemplate && (
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className={`${CARD_CLASS} max-w-xl w-full p-6 shadow-2xl space-y-4 relative overflow-hidden`}>
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-950 text-sm">
                API Send Payload ({payloadTemplate.name})
              </h3>
              <button
                type="button"
                onClick={() => setPayloadTemplate(null)}
                className="font-bold text-slate-500 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <pre className="bg-[#043629] text-emerald-300 p-4 rounded-xl overflow-x-auto text-[11px] font-mono">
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