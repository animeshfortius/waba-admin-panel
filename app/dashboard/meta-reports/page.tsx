"use client";

import { useEffect, useState, useCallback, useMemo } from "react";

interface WabaDetail {
  id: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhone: string;
  verifiedName: string;
  status: string;
  qualityRating: string;
  messagingLimit: string;
  metaSyncError: string | null;
}

interface UserChatReportMetrics {
  inboundReplies?: number;
  revertedCount?: number;
  unrevertedCount?: number;
  chatInboundCount?: number;
  flowInboundCount?: number;
  botOutboundCount?: number;
  allTimeInboundTotal?: number;
  allTimeChatCount?: number;
  allTimeFlowCount?: number;
  allTimeBotCount?: number;
  freeQuotaLimit?: number;
  freeServiceUsed?: number;
  freeServiceRemaining?: number;
  postFreeMessages?: number;
  postFreeEstimatedSpend?: number;
  isOverFreeQuota?: boolean;
}

interface UserMetaReport {
  userId: string;
  name: string;
  username: string;
  email: string;
  role: string;
  apiKey?: string;
  walletBalance: number;
  actualBalance?: number | null;
  virtualBalance?: number | null;
  wabaCount: number;
  wabas: WabaDetail[];
  metrics: {
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    metaSent: number;
    metaDelivered: number;
    localSent: number;
    spend: number;
  };
  chatMetrics?: UserChatReportMetrics;
}

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const HEADING_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

const INITIAL_TOTALS = {
  totalUsers: 0,
  totalWabas: 0,
  sent: 0,
  delivered: 0,
  read: 0,
  failed: 0,
  spend: 0,
  inboundReplies: 0,
  revertedCount: 0,
  chatInboundCount: 0,
  flowInboundCount: 0,
  botOutboundCount: 0,
  allTimeInboundTotal: 0,
  freeServiceUsed: 0,
  postFreeMessages: 0,
  postFreeEstimatedSpend: 0,
};

function getDateStringWithOffset(offsetDays = 0) {
  const d = new Date(Date.now() - offsetDays * 24 * 60 * 60 * 1000);
  return d.toISOString().split("T")[0];
}

function formatNumber(val: number) {
  return Number(val || 0).toLocaleString("en-IN");
}

function formatINR(val: number) {
  return `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getPercent(part: number, total: number) {
  if (!total || total <= 0) return "0.0%";
  return `${((part / total) * 100).toFixed(1)}%`;
}

function maskApiKey(key?: string) {
  const clean = String(key || "").trim();
  if (!clean) return "Not Generated";
  if (clean.length <= 10) return `${clean.slice(0, 3)}••••`;
  return `${clean.slice(0, 6)}••••••${clean.slice(-4)}`;
}

function getQualityBadgeStyle(quality: string) {
  const q = String(quality || "").toUpperCase();
  if (q === "GREEN") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (q === "YELLOW") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  if (q === "RED") {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  return "bg-[#f3f7f5] text-slate-600 border-slate-200";
}

function getStatusBadgeStyle(status: string) {
  const s = String(status || "").toUpperCase();
  if (s === "CONNECTED" || s === "ONLINE" || s === "ACTIVE") {
    return "bg-emerald-50 text-[#043629] border-emerald-200";
  }
  if (!s || s === "UNKNOWN") {
    return "bg-[#f3f7f5] text-slate-600 border-slate-200";
  }
  return "bg-amber-50 text-amber-700 border-amber-200";
}

function getAccountBalanceValue(item: UserMetaReport): number {
  const actual = Number(item.actualBalance ?? 0);
  const wallet = Number(item.walletBalance ?? 0);
  const virtualBal = Number(item.virtualBalance ?? 0);

  if (Number.isFinite(actual) && actual !== 0) return actual;
  if (Number.isFinite(wallet) && wallet !== 0) return wallet;
  if (Number.isFinite(virtualBal) && virtualBal !== 0) return virtualBal;
  return Number.isFinite(actual) ? actual : 0;
}

function normalizeUserChatMetrics(item: UserMetaReport) {
  const cm = item.chatMetrics || {};
  const inboundReplies = Math.max(0, Number(cm.inboundReplies ?? 0));
  const revertedCount = Math.max(0, Number(cm.revertedCount ?? 0));
  const unrevertedCount = Math.max(
    0,
    Number(cm.unrevertedCount ?? inboundReplies - revertedCount)
  );
  const chatInboundCount = Math.max(0, Number(cm.chatInboundCount ?? 0));
  const flowInboundCount = Math.max(0, Number(cm.flowInboundCount ?? 0));
  const botOutboundCount = Math.max(0, Number(cm.botOutboundCount ?? 0));
  const allTimeInboundTotal = Math.max(
    inboundReplies,
    Number(cm.allTimeInboundTotal ?? inboundReplies)
  );
  const allTimeChatCount = Math.max(
    chatInboundCount,
    Number(cm.allTimeChatCount ?? chatInboundCount)
  );
  const allTimeFlowCount = Math.max(
    flowInboundCount,
    Number(cm.allTimeFlowCount ?? flowInboundCount)
  );
  const allTimeBotCount = Math.max(
    botOutboundCount,
    Number(cm.allTimeBotCount ?? botOutboundCount)
  );
  const freeQuotaLimit = Math.max(1, Number(cm.freeQuotaLimit ?? 1000));
  const rawFreeUsed = Math.max(
    0,
    Number(cm.freeServiceUsed ?? allTimeInboundTotal ?? inboundReplies ?? 0)
  );
  const freeUsedInTier = Math.min(rawFreeUsed, freeQuotaLimit);
  const postFreeMessages = Math.max(
    0,
    Number(cm.postFreeMessages ?? Math.max(0, rawFreeUsed - freeQuotaLimit))
  );
  const postFreeEstimatedSpend = Math.max(
    0,
    Number(cm.postFreeEstimatedSpend ?? 0)
  );
  const freeRemaining = Math.max(
    0,
    Number(cm.freeServiceRemaining ?? freeQuotaLimit - freeUsedInTier)
  );
  const isOverFreeQuota = Boolean(
    cm.isOverFreeQuota ?? (rawFreeUsed >= freeQuotaLimit || postFreeMessages > 0)
  );

  return {
    inboundReplies,
    revertedCount,
    unrevertedCount,
    chatInboundCount,
    flowInboundCount,
    botOutboundCount,
    allTimeInboundTotal,
    allTimeChatCount,
    allTimeFlowCount,
    allTimeBotCount,
    freeQuotaLimit,
    freeUsedInTier,
    freeRemaining,
    postFreeMessages,
    postFreeEstimatedSpend,
    isOverFreeQuota,
  };
}

export default function AdminMetaReportsDashboard() {
  const [viewerRole, setViewerRole] = useState<string>("SUPER_ADMIN");
  const [reports, setReports] = useState<UserMetaReport[]>([]);
  const [userOptions, setUserOptions] = useState<
    Array<{ userId: string; name: string; username: string }>
  >([]);
  const [totals, setTotals] = useState(INITIAL_TOTALS);
  const [days, setDays] = useState<number>(0);
  const [isCustomRange, setIsCustomRange] = useState<boolean>(false);
  const [fromDate, setFromDate] = useState<string>("2020-01-01");
  const [toDate, setToDate] = useState<string>("");
  const [selectedUser, setSelectedUser] = useState("ALL");
  const [qualityFilter, setQualityFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [pageSize, setPageSize] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [autoSync, setAutoSync] = useState(false);
  const [error, setError] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [copiedKeyId, setCopiedKeyId] = useState<string>("");

  const normalizedViewerRole = String(viewerRole || "SUPER_ADMIN")
    .trim()
    .toUpperCase();
  const isSuperAdminViewer = normalizedViewerRole === "SUPER_ADMIN";

  useEffect(() => {
    setFromDate("2020-01-01");
    setToDate(getDateStringWithOffset(0));
  }, []);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.role) {
          setViewerRole(String(data.user.role).trim().toUpperCase());
        }
      })
      .catch(() => {});
  }, []);

  const toggleRevealKey = (userId: string) => {
    setRevealedKeys((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  const handleCopyApiKey = async (userId: string, apiKey?: string) => {
    if (!apiKey) return;
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopiedKeyId(userId);
      setTimeout(() => {
        setCopiedKeyId((prev) => (prev === userId ? "" : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const fetchMetaReports = useCallback(
    async (
      isManualSync = false,
      overrideCustom?: boolean,
      overrideFrom?: string,
      overrideTo?: string
    ) => {
      try {
        setError("");
        if (isManualSync) setSyncing(true);
        else setLoading(true);

        const useCustom =
          overrideCustom !== undefined ? overrideCustom : isCustomRange;
        const startVal = overrideFrom !== undefined ? overrideFrom : fromDate;
        const endVal = overrideTo !== undefined ? overrideTo : toDate;

        const params = new URLSearchParams({
          days: String(days),
          userId: selectedUser,
          live: "true",
          _ts: String(Date.now()),
        });

        if (useCustom && startVal && endVal) {
          params.set("startDate", startVal);
          params.set("endDate", endVal);
        }

        const res = await fetch(`/api/admin/meta-reports?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          setError(data.error || "Failed to fetch Meta reports");
        } else {
          const rawList: UserMetaReport[] = Array.isArray(data.reports)
            ? data.reports
            : [];
          const safeReports = isSuperAdminViewer
            ? rawList
            : rawList.filter(
                (r) =>
                  String(r?.role || "").trim().toUpperCase() !== "SUPER_ADMIN"
              );

          setReports(safeReports);
          setTotals({ ...INITIAL_TOTALS, ...(data.totals || {}) });

          if (safeReports.length > 0) {
            setUserOptions((prev) => {
              const map = new Map<
                string,
                { userId: string; name: string; username: string }
              >();
              if (selectedUser !== "ALL") {
                for (const u of prev) map.set(u.userId, u);
              }
              for (const r of safeReports) {
                map.set(r.userId, {
                  userId: r.userId,
                  name: r.name,
                  username: r.username,
                });
              }
              return Array.from(map.values());
            });
          }

          setLastSyncedAt(
            new Date().toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          );
        }
      } catch (err: any) {
        setError(err?.message || "Network error");
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [
      days,
      fromDate,
      isCustomRange,
      isSuperAdminViewer,
      selectedUser,
      toDate,
    ]
  );

  useEffect(() => {
    setCurrentPage(1);
    if (!isCustomRange) {
      fetchMetaReports(false, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, selectedUser, isCustomRange, isSuperAdminViewer]);

  useEffect(() => {
    if (!autoSync) return;
    const timer = setInterval(() => {
      fetchMetaReports(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [autoSync, fetchMetaReports]);

  const handlePresetClick = (presetDays: number) => {
    setIsCustomRange(false);
    setDays(presetDays);
    setFromDate(
      presetDays === 0 ? "2020-01-01" : getDateStringWithOffset(presetDays)
    );
    setToDate(getDateStringWithOffset(0));
    setCurrentPage(1);
  };

  const handleApplyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromDate || !toDate) return;
    if (fromDate > toDate) {
      setError("From Date cannot be greater than To Date.");
      return;
    }
    setCurrentPage(1);
    fetchMetaReports(false, true, fromDate, toDate);
  };

  const dropdownUsers = useMemo(() => {
    const map = new Map<
      string,
      { userId: string; name: string; username: string }
    >();
    for (const u of userOptions) {
      map.set(u.userId, u);
    }
    for (const r of reports) {
      if (!map.has(r.userId)) {
        map.set(r.userId, {
          userId: r.userId,
          name: r.name,
          username: r.username,
        });
      }
    }
    return Array.from(map.values());
  }, [reports, userOptions]);

  const filteredReports = reports.filter((r) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.username.toLowerCase().includes(q) ||
      (r.email || "").toLowerCase().includes(q) ||
      (r.apiKey || "").toLowerCase().includes(q) ||
      r.wabas.some(
        (w) =>
          (w.displayPhone || "").toLowerCase().includes(q) ||
          (w.verifiedName || "").toLowerCase().includes(q) ||
          (w.wabaId || "").toLowerCase().includes(q) ||
          (w.phoneNumberId || "").toLowerCase().includes(q)
      );

    if (!matchesSearch) return false;

    if (qualityFilter !== "ALL") {
      return r.wabas.some(
        (w) => String(w.qualityRating || "").toUpperCase() === qualityFilter
      );
    }

    return true;
  });

  const chatTotals = useMemo(() => {
    const computed = filteredReports.reduce(
      (acc, r) => {
        const cm = normalizeUserChatMetrics(r);
        acc.replies += cm.inboundReplies;
        acc.reverted += cm.revertedCount;
        acc.chatInbound += cm.chatInboundCount;
        acc.flowInbound += cm.flowInboundCount;
        acc.botOutbound += cm.botOutboundCount;
        acc.allTimeHistory += cm.allTimeInboundTotal;
        acc.freeUsed += cm.freeUsedInTier;
        acc.postFree += cm.postFreeMessages;
        acc.postFreeSpend += cm.postFreeEstimatedSpend;
        return acc;
      },
      {
        replies: 0,
        reverted: 0,
        chatInbound: 0,
        flowInbound: 0,
        botOutbound: 0,
        allTimeHistory: 0,
        freeUsed: 0,
        postFree: 0,
        postFreeSpend: 0,
      }
    );

    const isFiltered =
      selectedUser !== "ALL" ||
      qualityFilter !== "ALL" ||
      Boolean(searchTerm.trim());

    if (isFiltered) {
      return computed;
    }

    return {
      replies: Math.max(computed.replies, Number(totals.inboundReplies || 0)),
      reverted: Math.max(computed.reverted, Number(totals.revertedCount || 0)),
      chatInbound: Math.max(
        computed.chatInbound,
        Number(totals.chatInboundCount || 0)
      ),
      flowInbound: Math.max(
        computed.flowInbound,
        Number(totals.flowInboundCount || 0)
      ),
      botOutbound: Math.max(
        computed.botOutbound,
        Number(totals.botOutboundCount || 0)
      ),
      allTimeHistory: Math.max(
        computed.allTimeHistory,
        Number(totals.allTimeInboundTotal || 0)
      ),
      freeUsed: Math.max(computed.freeUsed, Number(totals.freeServiceUsed || 0)),
      postFree: Math.max(computed.postFree, Number(totals.postFreeMessages || 0)),
      postFreeSpend: Math.max(
        computed.postFreeSpend,
        Number(totals.postFreeEstimatedSpend || 0)
      ),
    };
  }, [filteredReports, totals, selectedUser, qualityFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const paginatedReports = filteredReports.slice(
    startIndex,
    startIndex + pageSize
  );

  const exportCsv = () => {
    const headers = [
      "User Name",
      "Username",
      "Email",
      "Role",
      "Panel API Key",
      "Connected WABAs",
      "WABA IDs",
      "Phone Number IDs",
      "Phone Numbers",
      "Verified Names",
      "Phone Status",
      "Quality Rating",
      "Messaging Tier",
      "Sent",
      "Meta Sent",
      "Local Log Sent",
      "Delivered",
      "Meta Delivered",
      "Delivery Rate",
      "Read",
      "Read Rate",
      "Failed",
      "Service Inbound (Range)",
      "All-Time Service History",
      "Chat Inbound",
      "Flow Inbound",
      "Bot Outbound",
      "Reverted Count",
      "Free Quota Used",
      "Free Quota Limit",
      "Post-Free Messages",
      "Post-Free Charge (INR)",
      "Spend (INR)",
      "Balance (INR)",
    ];

    const rows = filteredReports.map((r) => {
      const cm = normalizeUserChatMetrics(r);
      return [
        `"${r.name}"`,
        `"${r.username}"`,
        `"${r.email || ""}"`,
        r.role,
        `"${r.apiKey || ""}"`,
        r.wabaCount,
        `"${r.wabas.map((w) => w.wabaId).join(" | ") || "None"}"`,
        `"${r.wabas.map((w) => w.phoneNumberId).join(" | ") || "None"}"`,
        `"${r.wabas.map((w) => w.displayPhone).join(" | ") || "None"}"`,
        `"${r.wabas.map((w) => w.verifiedName).join(" | ") || "None"}"`,
        `"${r.wabas.map((w) => w.status).join(" | ") || "N/A"}"`,
        `"${r.wabas.map((w) => w.qualityRating).join(" | ") || "N/A"}"`,
        `"${r.wabas.map((w) => w.messagingLimit).join(" | ") || "N/A"}"`,
        r.metrics.sent,
        r.metrics.metaSent,
        r.metrics.localSent,
        r.metrics.delivered,
        r.metrics.metaDelivered,
        getPercent(r.metrics.delivered, r.metrics.sent),
        r.metrics.read,
        getPercent(r.metrics.read, r.metrics.delivered || r.metrics.sent),
        r.metrics.failed,
        cm.inboundReplies,
        cm.allTimeInboundTotal,
        cm.chatInboundCount,
        cm.flowInboundCount,
        cm.botOutboundCount,
        cm.revertedCount,
        cm.freeUsedInTier,
        cm.freeQuotaLimit,
        cm.postFreeMessages,
        cm.postFreeEstimatedSpend.toFixed(2),
        r.metrics.spend.toFixed(2),
        getAccountBalanceValue(r).toFixed(2),
      ];
    });

    const rangeLabel = isCustomRange
      ? `${fromDate}_to_${toDate}`
      : days === 0
      ? "all-time"
      : `${days}d`;
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `admin-meta-user-reports-${rangeLabel}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const activeRangeLabel = isCustomRange
    ? `${fromDate} → ${toDate}`
    : days === 0
    ? "All Time History"
    : days === 1
    ? "Last 24 Hours"
    : `Last ${days} Days`;

  const roleBadgeText =
    normalizedViewerRole === "WHITE_LABEL_RESELLER"
      ? "WHITE-LABEL RESELLER • META GRAPH v21.0"
      : normalizedViewerRole === "RESELLER"
      ? "RESELLER • META GRAPH v21.0"
      : "SUPER ADMIN • META GRAPH v21.0";

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 space-y-5 w-full text-xs text-slate-900"
      style={HEADING_FONT}
    >
      <div className={`${CARD_CLASS} p-5 md:p-6 space-y-4 relative overflow-hidden`}>
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pt-0.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-[#043629] border border-emerald-200">
                {roleBadgeText}
              </span>
              <span className="text-[11px] font-semibold text-slate-600 bg-[#f3f7f5] border border-slate-200 px-2.5 py-0.5 rounded-full">
                Window: {activeRangeLabel}
              </span>
              {lastSyncedAt && (
                <span className="text-[11px] text-slate-400 tabular-nums">
                  Last synced: {lastSyncedAt}
                </span>
              )}
            </div>
            <h1 className="text-xl md:text-2xl font-black text-slate-950 tracking-tight">
              Global Meta WABA Reports &amp; Account Health
            </h1>
            <p className="text-xs text-slate-500">
              User-wise visibility into panel API keys, connected WhatsApp
              Business Accounts, quality ratings, chat/flow/bot service history,
              1,000 free quota &amp; post-free charges.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[1, 7, 30, 0].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handlePresetClick(d)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                  !isCustomRange && days === d
                    ? "bg-[#043629] text-white border-[#043629] shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-[#f3f7f5]"
                }`}
              >
                {d === 1 ? "Last 24h" : d === 0 ? "All Time" : `Last ${d} Days`}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setIsCustomRange((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                isCustomRange
                  ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-[#f3f7f5]"
              }`}
            >
              📅 Custom Range
            </button>

            <button
              type="button"
              onClick={() => setAutoSync((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                autoSync
                  ? "bg-emerald-50 text-[#043629] border-emerald-300"
                  : "bg-[#f3f7f5] text-slate-600 border-slate-200 hover:bg-emerald-50/50"
              }`}
            >
              {autoSync ? "🟢 Auto-Sync: ON" : "⚪ Auto-Sync: OFF"}
            </button>

            <button
              type="button"
              onClick={() => fetchMetaReports(true)}
              disabled={syncing}
              className="px-4 py-2 rounded-xl bg-[#043629] hover:bg-[#064e3b] text-white text-xs font-extrabold transition cursor-pointer disabled:opacity-60 shadow-xs"
            >
              {syncing ? "Syncing Meta..." : "↻ Sync Live Meta"}
            </button>

            <button
              type="button"
              onClick={exportCsv}
              className="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#043629] border border-emerald-200 text-xs font-extrabold transition cursor-pointer"
            >
              ⬇ Export CSV
            </button>
          </div>
        </div>

        {isCustomRange && (
          <form
            onSubmit={handleApplyCustomRange}
            className="pt-4 border-t border-slate-100 flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-[11px] font-bold text-[#043629] mb-1">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#043629] mb-1">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                required
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#043629] hover:bg-[#064e3b] text-white text-xs font-extrabold transition cursor-pointer"
            >
              Apply Custom Range
            </button>
          </form>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className={`${CARD_CLASS} p-4`}>
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
            Accounts &amp; WABAs
          </div>
          <div className="text-2xl font-black text-slate-950 mt-1 tabular-nums">
            {formatNumber(totals.totalUsers)}
          </div>
          <div className="text-[11px] font-semibold text-emerald-700 mt-1 tabular-nums">
            {formatNumber(totals.totalWabas)} WABA numbers active
          </div>
        </div>

        <div className={`${CARD_CLASS} p-4`}>
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
            Total Sent
          </div>
          <div className="text-2xl font-black text-slate-950 mt-1 tabular-nums">
            {formatNumber(totals.sent)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Outbound dispatches
          </div>
        </div>

        <div className={`${CARD_CLASS} p-4`}>
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
            Delivered
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">
            {formatNumber(totals.delivered)}
          </div>
          <div className="text-[11px] font-semibold text-emerald-700 mt-1 tabular-nums">
            {getPercent(totals.delivered, totals.sent)} delivery rate
          </div>
        </div>

        <div className={`${CARD_CLASS} p-4`}>
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
            Read
          </div>
          <div className="text-2xl font-black text-sky-700 mt-1 tabular-nums">
            {formatNumber(totals.read)}
          </div>
          <div className="text-[11px] font-semibold text-sky-700 mt-1 tabular-nums">
            {getPercent(totals.read, totals.delivered || totals.sent)} read rate
          </div>
        </div>

        <div className={`${CARD_CLASS} p-4`}>
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
            Service (Chat / Flow / Bot)
          </div>
          <div className="text-2xl font-black text-[#043629] mt-1 tabular-nums">
            {formatNumber(chatTotals.replies)}
          </div>
          <div className="text-[10px] font-semibold text-slate-600 mt-1 tabular-nums">
            Chat: {formatNumber(chatTotals.chatInbound)} • Flow:{" "}
            {formatNumber(chatTotals.flowInbound)} • Bot:{" "}
            {formatNumber(chatTotals.botOutbound)}
          </div>
          <div className="text-[10px] font-semibold text-emerald-700 mt-0.5 tabular-nums">
            All-Time: {formatNumber(chatTotals.allTimeHistory)} • Reverted:{" "}
            {formatNumber(chatTotals.reverted)} • Post-1K:{" "}
            {formatNumber(chatTotals.postFree)} (
            {formatINR(chatTotals.postFreeSpend)})
          </div>
        </div>

        <div className={`${CARD_CLASS} p-4`}>
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
            Campaign Spend
          </div>
          <div className="text-2xl font-black text-slate-950 mt-1 tabular-nums">
            {formatINR(totals.spend)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Failed: {formatNumber(totals.failed)} (
            {getPercent(totals.failed, totals.sent)})
          </div>
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between`}>
        <div className="flex-1 max-w-md">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search user, username, email, API key, WABA ID, Phone ID, or phone..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 text-slate-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedUser}
            onChange={(e) => {
              setSelectedUser(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 bg-[#f3f7f5] cursor-pointer"
          >
            <option value="ALL">All Users ({dropdownUsers.length})</option>
            {dropdownUsers.map((u) => (
              <option key={u.userId} value={u.userId}>
                {u.name} (@{u.username})
              </option>
            ))}
          </select>

          <select
            value={qualityFilter}
            onChange={(e) => {
              setQualityFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 bg-[#f3f7f5] cursor-pointer"
          >
            <option value="ALL">Quality: All</option>
            <option value="GREEN">Quality: GREEN</option>
            <option value="YELLOW">Quality: YELLOW</option>
            <option value="RED">Quality: RED</option>
            <option value="UNKNOWN">Quality: UNKNOWN</option>
          </select>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500">Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-[#043629] bg-[#f3f7f5] cursor-pointer"
            >
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl text-xs font-semibold">
          {error}
        </div>
      )}

      <div className={`${CARD_CLASS} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f3f7f5] border-b border-slate-200 text-[10px] font-black text-[#043629] uppercase tracking-wider">
                <th className="p-4">User Profile &amp; API Key</th>
                <th className="p-4">WABA Accounts &amp; Meta Health</th>
                <th className="p-4 text-right">Sent</th>
                <th className="p-4 text-right">Delivered</th>
                <th className="p-4 text-right">Read</th>
                <th className="p-4 text-right">Failed</th>
                <th className="p-4 text-right">
                  Service (Chat/Flow/Bot) &amp; Spend
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-500 font-medium">
                    Fetching live WABA health, quality ratings, webhook chat
                    reports &amp; analytics from Meta Graph API...
                  </td>
                </tr>
              ) : paginatedReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-500 font-medium">
                    No matching user Meta reports found for the current filters.
                  </td>
                </tr>
              ) : (
                paginatedReports.map((item) => {
                  const isRevealed = Boolean(revealedKeys[item.userId]);
                  const hasKey = Boolean(String(item.apiKey || "").trim());
                  const displayBalance = getAccountBalanceValue(item);
                  const cm = normalizeUserChatMetrics(item);

                  return (
                    <tr
                      key={item.userId}
                      className="hover:bg-[#f3f7f5]/70 transition-colors"
                    >
                      <td className="p-4 align-top min-w-[235px] space-y-2">
                        <div>
                          <div className="font-bold text-slate-950 text-sm">
                            {item.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                            @{item.username}
                          </div>
                          {item.email && (
                            <div className="text-[11px] text-slate-400 truncate max-w-[225px]">
                              {item.email}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#f3f7f5] text-[#043629] border border-slate-200">
                            {item.role}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                            {item.wabaCount} WABA
                          </span>
                        </div>

                        <div className="p-2 rounded-xl bg-[#f3f7f5] border border-slate-200/90 space-y-1">
                          <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                            Panel API Key
                          </div>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-mono text-[11px] text-slate-800 break-all">
                              {isRevealed
                                ? item.apiKey || "Not Generated"
                                : maskApiKey(item.apiKey)}
                            </span>
                            {hasKey && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => toggleRevealKey(item.userId)}
                                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-emerald-50 text-[10px] font-semibold text-slate-700 cursor-pointer"
                                >
                                  {isRevealed ? "Hide" : "Show"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyApiKey(item.userId, item.apiKey)
                                  }
                                  className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[10px] font-bold text-[#043629] cursor-pointer"
                                >
                                  {copiedKeyId === item.userId ? "Copied" : "Copy"}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="p-4 align-top min-w-[320px] space-y-2">
                        {item.wabas.length === 0 ? (
                          <div className="p-2.5 rounded-xl bg-[#f3f7f5] border border-dashed border-slate-200 text-[11px] text-slate-400 italic">
                            No WABA account linked to this user
                          </div>
                        ) : (
                          item.wabas.map((w) => (
                            <div
                              key={w.id}
                              className="p-2.5 rounded-xl bg-[#f3f7f5]/85 border border-slate-200/85 space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-mono font-bold text-slate-950">
                                    {w.displayPhone || "N/A"}
                                  </span>
                                  {w.verifiedName && (
                                    <span className="ml-2 text-[11px] font-semibold text-slate-600">
                                      • {w.verifiedName}
                                    </span>
                                  )}
                                </div>

                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeStyle(
                                    w.status
                                  )}`}
                                >
                                  {w.status || "UNKNOWN"}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getQualityBadgeStyle(
                                    w.qualityRating
                                  )}`}
                                >
                                  Quality: {w.qualityRating || "UNKNOWN"}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                  Tier: {w.messagingLimit || "N/A"}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-slate-400">
                                {w.wabaId && <span>WABA ID: {w.wabaId}</span>}
                                {w.phoneNumberId && (
                                  <span>Phone ID: {w.phoneNumberId}</span>
                                )}
                              </div>

                              {w.metaSyncError && (
                                <div className="text-[10px] font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-2 py-1">
                                  Meta Sync Note: {w.metaSyncError}
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </td>

                      <td className="p-4 align-top text-right whitespace-nowrap tabular-nums">
                        <div className="font-black text-slate-950 text-sm">
                          {formatNumber(item.metrics.sent)}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Meta: {formatNumber(item.metrics.metaSent)} | Log:{" "}
                          {formatNumber(item.metrics.localSent)}
                        </div>
                      </td>

                      <td className="p-4 align-top text-right whitespace-nowrap tabular-nums">
                        <div className="font-black text-emerald-700 text-sm">
                          {formatNumber(item.metrics.delivered)}
                        </div>
                        <div className="text-[10px] font-semibold text-emerald-700/80 mt-0.5">
                          {getPercent(item.metrics.delivered, item.metrics.sent)}{" "}
                          • Meta: {formatNumber(item.metrics.metaDelivered)}
                        </div>
                      </td>

                      <td className="p-4 align-top text-right whitespace-nowrap tabular-nums">
                        <div className="font-black text-sky-700 text-sm">
                          {formatNumber(item.metrics.read)}
                        </div>
                        <div className="text-[10px] font-semibold text-sky-700/80 mt-0.5">
                          {getPercent(
                            item.metrics.read,
                            item.metrics.delivered || item.metrics.sent
                          )}
                        </div>
                      </td>

                      <td className="p-4 align-top text-right whitespace-nowrap tabular-nums">
                        <div className="font-black text-rose-600 text-sm">
                          {formatNumber(item.metrics.failed)}
                        </div>
                        <div className="text-[10px] font-semibold text-rose-600/80 mt-0.5">
                          {getPercent(item.metrics.failed, item.metrics.sent)}
                        </div>
                      </td>

                      <td className="p-4 align-top text-right whitespace-nowrap min-w-[215px] tabular-nums">
                        <div className="font-mono font-bold text-slate-950">
                          {formatINR(item.metrics.spend)}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Spend in range
                        </div>
                        <div className="font-mono text-[11px] font-bold text-emerald-700 mt-1 pt-1 border-t border-slate-100">
                          Bal: {formatINR(displayBalance)}
                        </div>

                        <div className="mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-600 space-y-0.5">
                          <div>
                            Replies:{" "}
                            <strong className="text-slate-950">
                              {formatNumber(cm.inboundReplies)}
                            </strong>{" "}
                            • Reverted:{" "}
                            <strong className="text-emerald-700">
                              {formatNumber(cm.revertedCount)}
                            </strong>
                            {cm.unrevertedCount > 0 && (
                              <span className="text-amber-700">
                                {" "}
                                ({formatNumber(cm.unrevertedCount)} open)
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Chat:{" "}
                            <strong>{formatNumber(cm.chatInboundCount)}</strong>{" "}
                            • Flow:{" "}
                            <strong>{formatNumber(cm.flowInboundCount)}</strong>{" "}
                            • Bot:{" "}
                            <strong>{formatNumber(cm.botOutboundCount)}</strong>
                          </div>
                          <div className="text-[10px] text-[#043629] font-semibold">
                            All-Time History:{" "}
                            {formatNumber(cm.allTimeInboundTotal)} (C:{" "}
                            {formatNumber(cm.allTimeChatCount)} | F:{" "}
                            {formatNumber(cm.allTimeFlowCount)} | B:{" "}
                            {formatNumber(cm.allTimeBotCount)})
                          </div>
                          <div>
                            Free 1,000:{" "}
                            <strong
                              className={
                                cm.isOverFreeQuota
                                  ? "text-amber-800"
                                  : "text-sky-700"
                              }
                            >
                              {formatNumber(cm.freeUsedInTier)}/
                              {formatNumber(cm.freeQuotaLimit)}
                            </strong>
                            <div className="text-[10px] font-bold text-amber-800">
                              After 1,000 Free:{" "}
                              {formatNumber(cm.postFreeMessages)} (
                              {formatINR(cm.postFreeEstimatedSpend)})
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 bg-[#f3f7f5] border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-600 font-medium tabular-nums">
            Showing{" "}
            <span className="font-bold text-slate-950">
              {filteredReports.length === 0 ? 0 : startIndex + 1}
            </span>{" "}
            to{" "}
            <span className="font-bold text-slate-950">
              {Math.min(startIndex + pageSize, filteredReports.length)}
            </span>{" "}
            of{" "}
            <span className="font-bold text-slate-950">
              {filteredReports.length}
            </span>{" "}
            users ({pageSize} per page)
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-emerald-50 text-[#043629] font-bold disabled:opacity-50 cursor-pointer"
            >
              ← Prev
            </button>

            <span className="px-3 py-1.5 rounded-lg bg-[#043629] text-white font-bold tabular-nums">
              Page {safeCurrentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() =>
                setCurrentPage((p) => Math.min(totalPages, p + 1))
              }
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-emerald-50 text-[#043629] font-bold disabled:opacity-50 cursor-pointer"
            >
              Next →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}