"use client";

import { useState, useEffect, useMemo } from "react";

function formatCost4(val: unknown): string {
  const num = Number(val ?? 0);
  return Number.isFinite(num) ? num.toFixed(4) : "0.0000";
}

function extractErrorParts(item: any): { code: string; reason: string } {
  const rawCode = String(item?.errorCode || "").trim();
  const rawReason = String(
    item?.errorReason || item?.errorDetails || item?.error || ""
  ).trim();

  let code = rawCode;
  let reason = rawReason;

  if (!code && rawReason) {
    const bracketMatch = rawReason.match(/\[Error\s+([^\]]+)\]/i);
    if (bracketMatch?.[1]) {
      code = bracketMatch[1].trim();
      reason = rawReason.replace(bracketMatch[0], "").trim();
    } else {
      const codeMatch = rawReason.match(/\b(13\d{3}|10\d{2}|200|368|80007)\b/);
      if (codeMatch?.[1]) {
        code = codeMatch[1];
      }
    }
  }

  if (code && reason.startsWith(`[Error ${code}]`)) {
    reason = reason.replace(`[Error ${code}]`, "").trim();
  }

  return {
    code,
    reason: reason || "Failed by Meta",
  };
}

function escapeCsv(val: unknown): string {
  const str = String(val ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<
    "campaign" | "delivery" | "schedule" | "fallback" | "api" | "service"
  >("campaign");
  const [dateRange, setDateRange] = useState("All");

  // Custom Date Range States
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [showDownloadNotification, setShowDownloadNotification] = useState(false);
  const [loading, setLoading] = useState(true);

  // Pagination & Rows Per Page states
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  // Input filter states
  const [inputChannel, setInputChannel] = useState("");
  const [inputTemplateSearch, setInputTemplateSearch] = useState("");
  const [inputCampaignStatus, setInputCampaignStatus] = useState("");
  const [inputIsJourney, setInputIsJourney] = useState("");

  // Applied filter states
  const [appliedChannel, setAppliedChannel] = useState("");
  const [appliedTemplateSearch, setAppliedTemplateSearch] = useState("");
  const [appliedCampaignStatus, setAppliedCampaignStatus] = useState("");
  const [appliedIsJourney, setAppliedIsJourney] = useState("");
  const [appliedDateRange, setAppliedDateRange] = useState("All");

  const [wabaChannels, setWabaChannels] = useState<any[]>([]);
  const [campaignFilter, setCampaignFilter] = useState("");

  const [apiStats, setApiStats] = useState({
    total: 0,
    sent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
  });
  const [tabStatsMap, setTabStatsMap] = useState<Record<string, any>>({});

  const [campaignData, setCampaignData] = useState<any[]>([]);
  const [deliveryData, setDeliveryData] = useState<any[]>([]);
  const [scheduleData, setScheduleData] = useState<any[]>([]);
  const [scheduleDeliveryData, setScheduleDeliveryData] = useState<any[]>([]);
  const [fallbackData, setFallbackData] = useState<any[]>([]);
  const [apiData, setApiData] = useState<any[]>([]);
  const [serviceData, setServiceData] = useState<any[]>([]);

  // Message Preview Sidebar State
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Delivery Status Report (View Details)
  const [detailsCampaign, setDetailsCampaign] = useState<any>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  // Pending Message Details / Repush Campaign (Resend)
  const [resendCampaign, setResendCampaign] = useState<any>(null);
  const [selectedRepushKeys, setSelectedRepushKeys] = useState<string[]>([]);
  const [resendWabaId, setResendWabaId] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  // CTA Report Modal
  const [ctaCampaign, setCtaCampaign] = useState<any>(null);
  const [ctaRows, setCtaRows] = useState<any[]>([]);
  const [loadingCta, setLoadingCta] = useState(false);
  const [showCtaModal, setShowCtaModal] = useState(false);

  useEffect(() => {
    const userId = localStorage.getItem("userId") || "admin";
    fetchLiveReports(userId);

    const interval = setInterval(() => {
      fetchLiveReports(userId);
    }, 5000);

    return () => clearInterval(interval);
  }, [
    activeTab,
    appliedDateRange,
    appliedCampaignStatus,
    customStartDate,
    customEndDate,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeTab,
    campaignFilter,
    appliedChannel,
    appliedTemplateSearch,
    appliedCampaignStatus,
    appliedIsJourney,
    appliedDateRange,
  ]);

  const fetchLiveReports = async (userId: string) => {
    try {
      const queryParams = new URLSearchParams({
        userId,
        tab: activeTab,
        dateRange: appliedDateRange,
        ...(appliedDateRange === "Custom" &&
          customStartDate && { startDate: customStartDate }),
        ...(appliedDateRange === "Custom" &&
          customEndDate && { endDate: customEndDate }),
        ...(appliedCampaignStatus && { status: appliedCampaignStatus }),
      });

      const res = await fetch(`/api/reports?${queryParams.toString()}`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) {
        setCampaignData(data.campaigns || []);
        setDeliveryData(data.deliveries || []);
        setScheduleData(data.schedules || []);
        setScheduleDeliveryData(data.scheduleDeliveries || []);
        setFallbackData(data.fallbacks || []);
        setApiData(data.apis || []);
        setServiceData(data.services || []);
        if (data.wabaAccounts) setWabaChannels(data.wabaAccounts);
        if (data.stats) setApiStats(data.stats);
        if (data.tabStats) setTabStatsMap(data.tabStats);
      }
    } catch (err) {
      console.error("Failed to fetch live reports:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFilters = () => {
    setAppliedChannel(inputChannel);
    setAppliedTemplateSearch(inputTemplateSearch);
    setAppliedCampaignStatus(inputCampaignStatus);
    setAppliedIsJourney(inputIsJourney);
    setAppliedDateRange(dateRange);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setInputChannel("");
    setInputTemplateSearch("");
    setInputCampaignStatus("");
    setInputIsJourney("");
    setDateRange("All");
    setCustomStartDate("");
    setCustomEndDate("");

    setAppliedChannel("");
    setAppliedTemplateSearch("");
    setAppliedCampaignStatus("");
    setAppliedIsJourney("");
    setAppliedDateRange("All");
    setCampaignFilter("");
    setCurrentPage(1);
  };

  const handleDownloadReport = () => {
    setShowDownloadNotification(true);
    setTimeout(() => setShowDownloadNotification(false), 5000);
  };

  const handleDownloadCampaignCSV = (campaignItem: any) => {
    const campaignName = String(
      campaignItem?.campaignInfo || campaignItem?.campaignName || ""
    ).trim();

    const matchingLogs = deliveryData.filter(
      (d) =>
        String(d.campaignName || d.campaignInfo || "").trim() === campaignName
    );

    const rowsToExport =
      matchingLogs.length > 0 ? matchingLogs : [campaignItem];

    const headers = [
      "Campaign",
      "Template",
      "Channel",
      "Recipient",
      "Status",
      "Message ID",
      "Error Code",
      "Error Reason",
      "Acknowledgement",
      "Cost",
      "Timestamp",
    ];

    const csvLines = [
      headers.map(escapeCsv).join(","),
      ...rowsToExport.map((row) => {
        const isFailed = String(row?.status || "").toUpperCase() === "FAILED";
        const errParts = isFailed
          ? extractErrorParts(row)
          : { code: "", reason: "" };
        return [
          row.campaignName || row.campaignInfo || campaignName || "N/A",
          row.templateName || row.templateInfo || "N/A",
          row.channel || "N/A",
          row.number || row.recipient || "N/A",
          row.status || "N/A",
          row.messageId || "N/A",
          errParts.code,
          errParts.reason,
          row.acknowledgement || "N/A",
          formatCost4(row.cost),
          row.createdAt || row.date || "N/A",
        ]
          .map(escapeCsv)
          .join(",");
      }),
    ];

    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = (campaignName || `report_${activeTab}`).replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );
    link.href = url;
    link.setAttribute("download", `${safeName}_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getCampaignBreakdown = (campaignItem: any) => {
    const campaignName = String(
      campaignItem?.campaignInfo || campaignItem?.campaignName || ""
    ).trim();
    const rows = deliveryData.filter(
      (d) =>
        String(d.campaignName || d.campaignInfo || "").trim() === campaignName
    );

    const total = rows.length || Number(campaignItem?.totalCount) || 0;
    const sent =
      rows.filter((r) => String(r.status || "").toUpperCase() === "SENT")
        .length || Number(campaignItem?.sentCount) || 0;
    const delivered =
      rows.filter((r) => String(r.status || "").toUpperCase() === "DELIVERED")
        .length || Number(campaignItem?.deliveredCount) || 0;
    const read =
      rows.filter((r) => String(r.status || "").toUpperCase() === "READ")
        .length || Number(campaignItem?.readCount) || 0;
    const failed =
      rows.filter((r) => String(r.status || "").toUpperCase() === "FAILED")
        .length || Number(campaignItem?.failedCount) || 0;
    const scheduled = rows.filter(
      (r) => String(r.status || "").toUpperCase() === "SCHEDULED"
    ).length;

    const totalCredit = rows.reduce(
      (sum, r) => sum + Number(r.costValue ?? r.cost ?? 0),
      0
    );

    const sampleRow = rows[0] || campaignItem;

    return {
      rows,
      total,
      sent,
      delivered,
      read,
      failed,
      scheduled,
      replied: 0,
      sending: 0,
      submitted: total,
      totalCredit:
        totalCredit > 0 ? totalCredit : Number(campaignItem?.cost || 0),
      bodyText: sampleRow?.bodyText || `Campaign: ${campaignName}`,
      mediaUrl: sampleRow?.mediaUrl || null,
    };
  };

  const openResendModal = (campaignItem: any) => {
    const bd = getCampaignBreakdown(campaignItem);
    const groupsMap = new Map<
      string,
      { key: string; status: string; errorCode: string; count: number }
    >();

    for (const r of bd.rows) {
      const st = String(r.status || "SENT").toUpperCase();
      const errCode =
        st === "FAILED" ? extractErrorParts(r).code || "META_ERR" : "";
      const key = `${st}__${errCode}`;
      const existing = groupsMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        groupsMap.set(key, { key, status: st, errorCode: errCode, count: 1 });
      }
    }

    const groups = Array.from(groupsMap.values());
    const failedOrPendingKeys = groups
      .filter((g) => g.status === "FAILED" || g.status === "SCHEDULED")
      .map((g) => g.key);

    setResendCampaign(campaignItem);
    setSelectedRepushKeys(failedOrPendingKeys);
    setResendMessage("");

    const matchedAcc = wabaChannels.find(
      (acc) =>
        acc.displayPhone === campaignItem.channel ||
        acc.displayName === campaignItem.channel ||
        acc.wabaId === campaignItem.channel
    );
    setResendWabaId(
      matchedAcc?.wabaId || wabaChannels[0]?.wabaId || campaignItem.channel || ""
    );
  };

  const resendStatusGroups = useMemo(() => {
    if (!resendCampaign) return [];
    const bd = getCampaignBreakdown(resendCampaign);
    const groupsMap = new Map<
      string,
      { key: string; status: string; errorCode: string; count: number }
    >();

    for (const r of bd.rows) {
      const st = String(r.status || "SENT").toUpperCase();
      const errCode =
        st === "FAILED" ? extractErrorParts(r).code || "META_ERR" : "";
      const key = `${st}__${errCode}`;
      const existing = groupsMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        groupsMap.set(key, { key, status: st, errorCode: errCode, count: 1 });
      }
    }

    return Array.from(groupsMap.values());
  }, [resendCampaign, deliveryData]);

  const selectedRepushCount = useMemo(() => {
    return resendStatusGroups
      .filter((g) => selectedRepushKeys.includes(g.key))
      .reduce((sum, g) => sum + g.count, 0);
  }, [resendStatusGroups, selectedRepushKeys]);

  const handleRepushSelected = async () => {
    if (!resendCampaign || selectedRepushKeys.length === 0) return;

    const campaignName = String(
      resendCampaign?.campaignInfo || resendCampaign?.campaignName || ""
    ).trim();
    const templateName = String(
      resendCampaign?.templateInfo || resendCampaign?.templateName || ""
    ).trim();

    const bd = getCampaignBreakdown(resendCampaign);
    const matchingRows = bd.rows.filter((r) => {
      const st = String(r.status || "SENT").toUpperCase();
      const errCode =
        st === "FAILED" ? extractErrorParts(r).code || "META_ERR" : "";
      return selectedRepushKeys.includes(`${st}__${errCode}`);
    });

    const numbers = Array.from(
      new Set(
        matchingRows
          .map((r) => String(r.number || r.recipient || "").replace(/\D/g, ""))
          .filter(Boolean)
      )
    );

    if (numbers.length === 0) {
      setResendMessage("No valid recipient numbers found in selected groups.");
      return;
    }

    setResending(true);
    setResendMessage("");

    try {
      const userId = localStorage.getItem("userId") || "admin";
      const matchedAccount = wabaChannels.find(
        (acc) => acc.wabaId === resendWabaId || acc.displayPhone === resendWabaId
      );

      const res = await fetch("/api/campaigns/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId,
          campaignName: `${campaignName}_REPUSH`,
          wabaId: matchedAccount?.wabaId || resendWabaId,
          phoneNumberId: matchedAccount?.phoneNumberId || undefined,
          numbers,
          templateName,
          language: "en_US",
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        alert("Campaign repushed successfully.");
        setResendMessage(data.message || "Campaign repushed successfully.");
        await fetchLiveReports(userId);
      } else {
        setResendMessage(data.error || "Repush failed.");
      }
    } catch {
      setResendMessage("Network error while repushing campaign.");
    } finally {
      setResending(false);
    }
  };

  const openCtaReportModal = async (campaignItem: any) => {
    const campaignName = String(
      campaignItem?.campaignInfo || campaignItem?.campaignName || ""
    ).trim();
    setCtaCampaign(campaignItem);
    setShowCtaModal(true);
    setLoadingCta(true);

    try {
      const qs = new URLSearchParams({
        campaignName,
        templateName: String(
          campaignItem?.templateInfo || campaignItem?.templateName || ""
        ),
      });
      const res = await fetch(`/api/reports/cta?${qs.toString()}`, {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        const apiRows = Array.isArray(data?.rows)
          ? data.rows
          : Array.isArray(data?.data)
            ? data.data
            : [];
        setCtaRows(apiRows);
      } else {
        setCtaRows([]);
      }
    } catch {
      setCtaRows([]);
    } finally {
      setLoadingCta(false);
    }
  };

  const handleDownloadCtaCSV = () => {
    if (!ctaCampaign) return;
    const headers = [
      "DATETIME",
      "SENDER NUMBER",
      "WABA NUMBER",
      "RESPONSE TEXT",
      "TEMPLATE NAME",
      "PROFILE NAME",
    ];
    const csvLines = [
      headers.map(escapeCsv).join(","),
      ...ctaRows.map((row: any) =>
        [
          row.datetime || row.createdAt || "N/A",
          row.senderNumber || row.from || "N/A",
          row.wabaNumber || ctaCampaign.channel || "N/A",
          row.responseText || row.buttonText || "N/A",
          row.templateName || ctaCampaign.templateInfo || "N/A",
          row.profileName || "N/A",
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = String(ctaCampaign.campaignInfo || "cta_report").replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );
    link.href = url;
    link.setAttribute("download", `${safeName}_cta_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const matchesCommonFilters = (item: any) => {
    if (appliedChannel) {
      const cleanSelected = appliedChannel.replace(/\D/g, "");
      const cleanItemChannel = String(item.channel || "").replace(/\D/g, "");
      const matchesDigits =
        cleanSelected &&
        cleanItemChannel &&
        (cleanItemChannel.includes(cleanSelected) ||
          cleanSelected.includes(cleanItemChannel));
      const matchesText = String(item.channel || "")
        .toLowerCase()
        .includes(appliedChannel.toLowerCase());
      if (!matchesDigits && !matchesText) {
        return false;
      }
    }
    if (
      appliedCampaignStatus &&
      String(item.status || "").toUpperCase() !==
        appliedCampaignStatus.toUpperCase()
    ) {
      return false;
    }
    if (appliedTemplateSearch) {
      const q = appliedTemplateSearch.toLowerCase();
      const haystack = `${item.templateName || ""} ${item.templateInfo || ""} ${
        item.campaignName || ""
      } ${item.campaignInfo || ""} ${item.bodyText || ""} ${
        item.number || ""
      }`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (appliedIsJourney === "Yes") {
      const text = `${item.campaignName || ""} ${item.campaignInfo || ""} ${
        item.templateName || ""
      } ${item.interfaceType || ""}`.toUpperCase();
      if (!text.includes("DIRECT") && !text.includes("SERVICE")) {
        return false;
      }
    } else if (appliedIsJourney === "No") {
      const text = `${item.campaignName || ""} ${item.campaignInfo || ""} ${
        item.templateName || ""
      } ${item.interfaceType || ""}`.toUpperCase();
      if (text.includes("DIRECT") || text.includes("SERVICE")) {
        return false;
      }
    }
    return true;
  };

  const filteredCampaigns = useMemo(() => {
    return campaignData.filter((item) => {
      if (campaignFilter && item.campaignInfo !== campaignFilter) return false;
      if (appliedChannel) {
        const cleanSelected = appliedChannel.replace(/\D/g, "");
        const cleanItemChannel = String(item.channel || "").replace(/\D/g, "");
        const matchesDigits =
          cleanSelected &&
          cleanItemChannel &&
          (cleanItemChannel.includes(cleanSelected) ||
            cleanSelected.includes(cleanItemChannel));
        const matchesText = String(item.channel || "")
          .toLowerCase()
          .includes(appliedChannel.toLowerCase());
        if (!matchesDigits && !matchesText) {
          return false;
        }
      }
      if (
        appliedTemplateSearch &&
        !String(item.templateInfo || "")
          .toLowerCase()
          .includes(appliedTemplateSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [
    campaignData,
    campaignFilter,
    appliedChannel,
    appliedTemplateSearch,
  ]);

  const filteredDeliveries = useMemo(() => {
    return deliveryData.filter((item) => {
      if (campaignFilter && item.campaignName !== campaignFilter) return false;
      return matchesCommonFilters(item);
    });
  }, [
    deliveryData,
    campaignFilter,
    appliedChannel,
    appliedCampaignStatus,
    appliedTemplateSearch,
    appliedIsJourney,
  ]);

  const filteredSchedules = useMemo(() => {
    const sourceList =
      scheduleDeliveryData.length > 0 ? scheduleDeliveryData : scheduleData;
    return sourceList.filter((item) => matchesCommonFilters(item));
  }, [
    scheduleDeliveryData,
    scheduleData,
    appliedChannel,
    appliedCampaignStatus,
    appliedTemplateSearch,
    appliedIsJourney,
  ]);

  const filteredFallbacks = useMemo(() => {
    return fallbackData.filter((item) => matchesCommonFilters(item));
  }, [
    fallbackData,
    appliedChannel,
    appliedCampaignStatus,
    appliedTemplateSearch,
    appliedIsJourney,
  ]);

  const filteredApis = useMemo(() => {
    return apiData.filter((item) => matchesCommonFilters(item));
  }, [
    apiData,
    appliedChannel,
    appliedCampaignStatus,
    appliedTemplateSearch,
    appliedIsJourney,
  ]);

  const filteredServices = useMemo(() => {
    return serviceData.filter((item) => matchesCommonFilters(item));
  }, [
    serviceData,
    appliedChannel,
    appliedCampaignStatus,
    appliedTemplateSearch,
    appliedIsJourney,
  ]);

  const activeDataset = useMemo(() => {
    switch (activeTab) {
      case "campaign":
        return filteredCampaigns;
      case "delivery":
        return filteredDeliveries;
      case "schedule":
        return filteredSchedules;
      case "fallback":
        return filteredFallbacks;
      case "api":
        return filteredApis;
      case "service":
        return filteredServices;
      default:
        return filteredCampaigns;
    }
  }, [
    activeTab,
    filteredCampaigns,
    filteredDeliveries,
    filteredSchedules,
    filteredFallbacks,
    filteredApis,
    filteredServices,
  ]);

  const totalPages = Math.ceil(activeDataset.length / rowsPerPage) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return activeDataset.slice(start, start + rowsPerPage);
  }, [activeDataset, currentPage, rowsPerPage]);

  const stats = useMemo(() => {
    if (
      tabStatsMap[activeTab] &&
      !campaignFilter &&
      !appliedChannel &&
      !appliedCampaignStatus &&
      !appliedTemplateSearch &&
      !appliedIsJourney
    ) {
      return {
        total: tabStatsMap[activeTab].total || 0,
        sent: tabStatsMap[activeTab].sent || 0,
        delivered: tabStatsMap[activeTab].delivered || 0,
        read: tabStatsMap[activeTab].read || 0,
        failed: tabStatsMap[activeTab].failed || 0,
      };
    }

    const targetList =
      activeTab === "campaign" ? filteredCampaigns : activeDataset;
    let total = targetList.length;
    let sent = 0,
      delivered = 0,
      read = 0,
      failed = 0;

    if (activeTab === "campaign" && !campaignFilter) {
      total = filteredCampaigns.reduce(
        (acc, curr) => acc + (Number(curr.totalCount) || 1),
        0
      );
      sent = apiStats.sent;
      delivered = apiStats.delivered;
      read = apiStats.read;
      failed = apiStats.failed;
    } else {
      targetList.forEach((item) => {
        const s = (item.status || "").toUpperCase();
        if (s === "SENT") sent++;
        else if (s === "DELIVERED") delivered++;
        else if (s === "READ") read++;
        else if (s === "FAILED") failed++;
      });
      total = targetList.length;
    }

    return {
      total: total || 0,
      sent: sent || 0,
      delivered: delivered || 0,
      read: read || 0,
      failed: failed || 0,
    };
  }, [
    activeTab,
    filteredCampaigns,
    activeDataset,
    campaignFilter,
    apiStats,
    tabStatsMap,
    appliedChannel,
    appliedCampaignStatus,
    appliedTemplateSearch,
    appliedIsJourney,
  ]);

  const renderErrorColumnCell = (item: any) => {
    const isFailed = String(item.status || "").toUpperCase() === "FAILED";
    if (!isFailed) {
      return <span className="text-gray-400 font-mono text-[10px]">—</span>;
    }
    const { code, reason } = extractErrorParts(item);
    return (
      <div className="text-[10px] text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1 font-sans leading-snug max-w-[240px]">
        {code && <div className="font-bold font-mono">Error Code: {code}</div>}
        <div>Reason: {reason}</div>
      </div>
    );
  };

  const renderDeliveryStyleTable = (rows: any[], emptyText: string) => (
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-gray-50 text-gray-500 uppercase tracking-wider border-b font-bold text-[11px]">
          <th className="p-3">Received Date</th>
          <th className="p-3">Campaign</th>
          <th className="p-3">Channel</th>
          <th className="p-3">Number</th>
          <th className="p-3">Status</th>
          <th className="p-3 w-[230px]">Error / Reason</th>
          <th className="p-3">Message ID</th>
          <th className="p-3 w-[210px]">Acknowledgement</th>
          <th className="p-3">Cost</th>
          <th className="p-3 w-[230px]">TIMESTAMP</th>
          <th className="p-3 text-center">Action</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {rows.length === 0 ? (
          <tr>
            <td colSpan={11} className="p-8 text-center text-gray-400">
              {emptyText}
            </td>
          </tr>
        ) : (
          rows.map((item) => {
            const statusUpper = String(item.status || "").toUpperCase();
            return (
              <tr key={item.id} className="hover:bg-gray-50 transition">
                <td className="p-3 font-mono">
                  {item.date || item.scheduledAt || "N/A"}
                </td>
                <td className="p-3 font-bold text-gray-800">
                  <div>{item.campaignName || item.campaignInfo || "N/A"}</div>
                  {item.bodyText && (
                    <div className="text-[10px] font-normal text-gray-500 truncate max-w-[220px]">
                      {item.bodyText}
                    </div>
                  )}
                </td>
                <td className="p-3 font-mono">{item.channel}</td>
                <td className="p-3 font-mono font-bold text-gray-900">
                  {item.number || "—"}
                </td>
                <td className="p-3">
                  <span
                    className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                      statusUpper === "READ"
                        ? "bg-indigo-100 text-indigo-800"
                        : statusUpper === "DELIVERED"
                        ? "bg-emerald-100 text-emerald-800"
                        : statusUpper === "SENT"
                        ? "bg-blue-100 text-blue-800"
                        : statusUpper === "SCHEDULED"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {item.status} {statusUpper === "READ" && "✓✓"}
                  </span>
                </td>
                <td className="p-3 w-[230px]">{renderErrorColumnCell(item)}</td>
                <td
                  className="p-3 font-mono text-gray-400 truncate max-w-[100px]"
                  title={item.messageId}
                >
                  {item.messageId || "N/A"}
                </td>
                <td className="p-3 font-mono text-[10px] text-gray-600 w-[210px] break-words leading-tight">
                  <div>{item.acknowledgement || "N/A"}</div>
                </td>
                <td className="p-3 font-mono font-bold text-emerald-600">
                  ₹{formatCost4(item.cost)}
                </td>
                <td className="p-3 font-mono text-[11px] text-gray-700 w-[230px]">
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : item.date || "N/A"}
                </td>
                <td className="p-3 text-center">
                  <button
                    onClick={() => {
                      setSelectedItem(item);
                      setShowPreviewModal(true);
                    }}
                    className="bg-blue-50 text-blue-600 px-3 py-1 rounded-lg font-bold hover:bg-blue-100 cursor-pointer"
                  >
                    View
                  </button>
                </td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );

  return (
    <div className="space-y-6 w-full p-4 lg:p-6 text-xs font-sans">
      {/* Top Header & Breadcrumb */}
      <div className="flex justify-between items-center bg-white p-4 rounded-xl border shadow-sm">
        <div>
          <div className="text-xs text-gray-400">
            Home › WhatsApp › Campaign Activity › {activeTab.toUpperCase()}{" "}
            REPORT
            {campaignFilter && (
              <span className="text-emerald-600 font-bold">
                {" "}
                › Campaign: {campaignFilter}
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold text-gray-800 capitalize">
            {campaignFilter
              ? `Delivery Report for "${campaignFilter}"`
              : `${activeTab} Activity Report`}
          </h1>
        </div>

        <div className="flex items-center space-x-2">
          {campaignFilter && (
            <button
              onClick={() => setCampaignFilter("")}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold px-3 py-2 rounded-xl text-xs transition cursor-pointer"
            >
              ← Back to All Campaigns
            </button>
          )}
          <button
            onClick={handleDownloadReport}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl text-xs shadow flex items-center space-x-1.5 transition cursor-pointer"
          >
            <span>📥</span>
            <span>Download Report</span>
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {showDownloadNotification && (
        <div className="bg-sky-50 border border-sky-200 text-sky-900 p-4 rounded-2xl shadow-xl flex items-center justify-between text-xs animate-pulse">
          <div className="flex items-center space-x-3">
            <span className="text-2xl">ℹ️</span>
            <div>
              <p className="font-bold text-sm">Report Generation in Progress</p>
              <p className="text-sky-700">
                Your report is being generated from Meta live logs. A download
                link will be available shortly.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowDownloadNotification(false)}
            className="text-sky-500 font-bold hover:text-sky-700 text-base cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Sub-Tabs Bar */}
      <div className="bg-white p-2 rounded-xl border shadow-sm flex flex-wrap gap-2 items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "campaign", label: "📊 Campaign Report" },
            { id: "delivery", label: "🚚 Delivery Report" },
            { id: "schedule", label: "📅 Schedule Report" },
            { id: "fallback", label: "🔀 Fallback Report" },
            { id: "api", label: "🔌 API Report" },
            { id: "service", label: "🛠️ Service Report" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                if (tab.id !== "delivery") setCampaignFilter("");
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === tab.id
                  ? "bg-emerald-600 text-white shadow"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Date Picker Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowDatePicker(!showDatePicker)}
            className="border bg-gray-50 hover:bg-gray-100 px-3.5 py-2 rounded-xl text-xs font-bold text-gray-700 flex items-center space-x-2 transition cursor-pointer"
          >
            <span>📅</span>
            <span>
              {dateRange === "Custom" && customStartDate && customEndDate
                ? `${customStartDate} to ${customEndDate}`
                : dateRange}
            </span>
            <span>▼</span>
          </button>

          {showDatePicker && (
            <div className="absolute right-0 mt-2 bg-white border rounded-2xl shadow-2xl p-4 z-30 w-80 space-y-3 text-xs">
              <div className="flex justify-between items-center border-b pb-2 font-bold text-gray-700">
                <span>Select Date Range</span>
                <button
                  onClick={() => setShowDatePicker(false)}
                  className="text-gray-400"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setDateRange("All");
                    setShowDatePicker(false);
                  }}
                  className={`p-2 border rounded-lg text-left font-bold cursor-pointer ${
                    dateRange === "All"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : "hover:bg-gray-50"
                  }`}
                >
                  All (Default)
                </button>
                <button
                  onClick={() => {
                    setDateRange("Today");
                    setShowDatePicker(false);
                  }}
                  className={`p-2 border rounded-lg text-left font-medium cursor-pointer ${
                    dateRange === "Today"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : "hover:bg-gray-50"
                  }`}
                >
                  Today
                </button>
                <button
                  onClick={() => {
                    setDateRange("Yesterday");
                    setShowDatePicker(false);
                  }}
                  className={`p-2 border rounded-lg text-left font-medium cursor-pointer ${
                    dateRange === "Yesterday"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : "hover:bg-gray-50"
                  }`}
                >
                  Yesterday
                </button>
                <button
                  onClick={() => {
                    setDateRange("Last 7 Days");
                    setShowDatePicker(false);
                  }}
                  className={`p-2 border rounded-lg text-left font-medium cursor-pointer ${
                    dateRange === "Last 7 Days"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : "hover:bg-gray-50"
                  }`}
                >
                  Last 7 Days
                </button>
                <button
                  onClick={() => {
                    setDateRange("Last 30 Days");
                    setShowDatePicker(false);
                  }}
                  className={`p-2 border rounded-lg text-left font-medium cursor-pointer ${
                    dateRange === "Last 30 Days"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : "hover:bg-gray-50"
                  }`}
                >
                  Last 30 Days
                </button>
              </div>

              <div className="border-t pt-2 space-y-2">
                <span className="font-bold text-gray-600 block">
                  Custom Range:
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-gray-500">From:</label>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="w-full border rounded-lg p-1.5 text-xs bg-gray-50 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500">To:</label>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="w-full border rounded-lg p-1.5 text-xs bg-gray-50 font-mono"
                    />
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (customStartDate && customEndDate) {
                      setDateRange("Custom");
                      setShowDatePicker(false);
                    }
                  }}
                  className="w-full bg-emerald-600 text-white font-bold py-1.5 rounded-lg hover:bg-emerald-700 transition cursor-pointer"
                >
                  Apply Custom Range
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* METRIC SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-2xl border shadow-xs text-center">
          <div className="text-gray-400 font-semibold text-[10px]">TOTAL</div>
          <div className="text-lg font-bold text-gray-800 mt-1">
            {stats.total}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border shadow-xs text-center">
          <div className="text-gray-400 font-semibold text-[10px]">SENT</div>
          <div className="text-lg font-bold text-blue-600 mt-1">
            {stats.sent}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border shadow-xs text-center">
          <div className="text-gray-400 font-semibold text-[10px]">
            DELIVERED
          </div>
          <div className="text-lg font-bold text-emerald-600 mt-1">
            {stats.delivered}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border shadow-xs text-center">
          <div className="text-gray-400 font-semibold text-[10px]">READ</div>
          <div className="text-lg font-bold text-indigo-600 mt-1">
            {stats.read}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border shadow-xs text-center">
          <div className="text-gray-400 font-semibold text-[10px]">FAILED</div>
          <div className="text-lg font-bold text-red-600 mt-1">
            {stats.failed}
          </div>
        </div>
      </div>

      {/* FILTER RECORDS SECTION */}
      <div className="bg-white p-5 rounded-2xl border shadow-sm space-y-4">
        <div className="flex justify-between items-center border-b pb-3">
          <h3 className="font-bold text-sm text-gray-800 flex items-center space-x-2">
            <span>🔍</span>
            <span>
              Filter Records ({activeTab.toUpperCase()})
              {campaignFilter && ` for "${campaignFilter}"`}
            </span>
          </h3>
          <div className="space-x-2">
            <button
              onClick={handleResetFilters}
              className="text-xs text-gray-500 font-semibold hover:text-gray-800 px-3 py-1.5 cursor-pointer"
            >
              Reset
            </button>
            <button
              onClick={handleApplyFilters}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow transition cursor-pointer"
            >
              Apply Filter
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-gray-600 mb-1">
              Select Channel
            </label>
            <select
              value={inputChannel}
              onChange={(e) => setInputChannel(e.target.value)}
              className="w-full border rounded-xl p-2.5 bg-gray-50 focus:outline-none font-bold"
            >
              <option value="">
                All Channels ({wabaChannels.length} Connected)
              </option>
              {wabaChannels.map((acc, idx) => (
                <option
                  key={idx}
                  value={acc.displayPhone || acc.displayName || acc.wabaId}
                >
                  {acc.displayName
                    ? `${acc.displayName} (${acc.displayPhone || acc.wabaId})`
                    : acc.displayPhone || acc.wabaId}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-gray-600 mb-1">
              Template / Chat Search
            </label>
            <input
              type="text"
              placeholder="Search template or message..."
              value={inputTemplateSearch}
              onChange={(e) => setInputTemplateSearch(e.target.value)}
              className="w-full border rounded-xl p-2.5 bg-gray-50 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-600 mb-1">
              Status
            </label>
            <select
              value={inputCampaignStatus}
              onChange={(e) => setInputCampaignStatus(e.target.value)}
              className="w-full border rounded-xl p-2.5 bg-gray-50 focus:outline-none"
            >
              <option value="">All Status</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="READ">READ</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="SENT">SENT</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-gray-600 mb-1">
              Direct / Service Chat
            </label>
            <select
              value={inputIsJourney}
              onChange={(e) => setInputIsJourney(e.target.value)}
              className="w-full border rounded-xl p-2.5 bg-gray-50 focus:outline-none"
            >
              <option value="">All</option>
              <option value="Yes">Direct / Service Chat</option>
              <option value="No">Campaign / Other</option>
            </select>
          </div>
        </div>
      </div>

      {/* DATA TABLES + PREVIEW SECTION */}
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col">
        <div className="flex flex-col lg:flex-row">
          <div
            className={`flex-1 overflow-x-auto transition-all ${
              showPreviewModal ? "lg:w-2/3" : "w-full"
            }`}
          >
            {loading ? (
              <div className="p-12 text-center text-gray-500 font-semibold">
                Loading live reports from Meta & database...
              </div>
            ) : (
              <>
                {/* CAMPAIGN REPORT TAB */}
                {activeTab === "campaign" && (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-gray-50 text-gray-500 uppercase tracking-wider border-b font-bold text-[11px]">
                        <th className="p-4">Campaign Date</th>
                        <th className="p-4">Campaign Info</th>
                        <th className="p-4">Template Info</th>
                        <th className="p-4">Interface / Channel</th>
                        <th className="p-4">Cost</th>
                        <th className="p-4">Total Count</th>
                        <th className="p-4 w-[230px]">TIMESTAMP</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 w-[230px]">Error / Reason</th>
                        <th className="p-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {paginatedData.length === 0 ? (
                        <tr>
                          <td
                            colSpan={10}
                            className="p-8 text-center text-gray-400"
                          >
                            No campaign reports found.
                          </td>
                        </tr>
                      ) : (
                        paginatedData.map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-gray-50 transition"
                          >
                            <td className="p-4 font-mono text-gray-700">
                              {item.date}
                            </td>
                            <td className="p-4 font-bold text-gray-900">
                              {item.campaignInfo}
                            </td>
                            <td className="p-4 text-emerald-700 font-medium">
                              {item.templateInfo}
                            </td>
                            <td className="p-4 font-mono">{item.channel}</td>
                            <td className="p-4 font-mono font-bold text-gray-800">
                              ₹{formatCost4(item.cost)}
                            </td>
                            <td className="p-4 font-bold">{item.totalCount}</td>
                            <td className="p-4 font-mono text-[11px] text-gray-700 w-[230px]">
                              {item.createdAt
                                ? new Date(item.createdAt).toLocaleString(
                                    "en-IN",
                                    {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      hour12: true,
                                    }
                                  )
                                : item.date || "N/A"}
                            </td>
                            <td className="p-4">
                              <span
                                className={`font-bold px-2.5 py-1 rounded-full text-[10px] ${
                                  String(item.status || "").toUpperCase() ===
                                  "SCHEDULED"
                                    ? "bg-amber-100 text-amber-800"
                                    : String(item.status || "").toUpperCase() ===
                                      "FAILED"
                                    ? "bg-red-100 text-red-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="p-4 w-[230px]">
                              {renderErrorColumnCell(item)}
                            </td>
                            <td className="p-4 text-center">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setDetailsCampaign(item);
                                    setShowDetailsModal(true);
                                  }}
                                  className="bg-slate-50 text-slate-700 border border-slate-200 px-2 py-1 rounded-lg font-bold hover:bg-slate-100 cursor-pointer"
                                  title="View Details"
                                >
                                  👁️
                                </button>
                                <button
                                  onClick={() => {
                                    setCampaignFilter(item.campaignInfo);
                                    setActiveTab("delivery");
                                  }}
                                  className="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-1 rounded-lg font-bold hover:bg-blue-100 cursor-pointer"
                                  title="Delivery Reports"
                                >
                                  🚚
                                </button>
                                <button
                                  onClick={() => handleDownloadCampaignCSV(item)}
                                  className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-1 rounded-lg font-bold hover:bg-emerald-100 cursor-pointer"
                                  title="Download Report (CSV/Excel)"
                                >
                                  📥
                                </button>
                                <button
                                  onClick={() => openResendModal(item)}
                                  className="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-1 rounded-lg font-bold hover:bg-amber-100 cursor-pointer"
                                  title="Resend Campaign"
                                >
                                  🔁
                                </button>
                                <button
                                  onClick={() => openCtaReportModal(item)}
                                  className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-1 rounded-lg font-bold hover:bg-indigo-100 cursor-pointer"
                                  title="CTA Report"
                                >
                                  📊
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}

                {/* DELIVERY REPORT TAB */}
                {activeTab === "delivery" &&
                  renderDeliveryStyleTable(
                    paginatedData,
                    "No delivery reports found."
                  )}

                {/* SCHEDULE REPORT TAB */}
                {activeTab === "schedule" &&
                  renderDeliveryStyleTable(
                    paginatedData,
                    "No schedule reports found."
                  )}

                {/* FALLBACK REPORT TAB */}
                {activeTab === "fallback" &&
                  renderDeliveryStyleTable(
                    paginatedData,
                    "No fallback reports found."
                  )}

                {/* API REPORT TAB */}
                {activeTab === "api" &&
                  renderDeliveryStyleTable(paginatedData, "No API reports found.")}

                {/* SERVICE & DIRECT CHAT REPORT TAB */}
                {activeTab === "service" &&
                  renderDeliveryStyleTable(
                    paginatedData,
                    "No service or direct chat reports found."
                  )}
              </>
            )}
          </div>

          {/* RIGHT SIDE MOBILE PREVIEW MODAL */}
          {showPreviewModal && selectedItem && (
            <div className="lg:w-80 border-t lg:border-t-0 lg:border-l bg-gray-50 p-4 flex flex-col justify-between shadow-lg relative">
              <div>
                <div className="flex justify-between items-center border-b pb-2 mb-3">
                  <span className="font-bold text-gray-800">
                    Actual Sent Message Preview
                  </span>
                  <button
                    onClick={() => setShowPreviewModal(false)}
                    className="text-gray-500 font-bold hover:text-black cursor-pointer text-sm"
                  >
                    ✕
                  </button>
                </div>

                {/* Realistic Mobile Frame */}
                <div className="bg-black rounded-3xl p-3 shadow-2xl border-4 border-gray-800">
                  <div className="bg-emerald-900 text-white rounded-2xl p-3 space-y-2 text-[11px] font-sans">
                    <div className="flex justify-between items-center text-[9px] text-emerald-300 border-b border-emerald-800 pb-1">
                      <span>WhatsApp Business</span>
                      <span>11:20 AM</span>
                    </div>
                    <div className="bg-white text-gray-900 p-3 rounded-xl shadow space-y-2">
                      <div className="font-bold text-emerald-800 text-xs">
                        {selectedItem.templateName ||
                          selectedItem.campaignInfo ||
                          selectedItem.campaignName}
                      </div>
                      <p className="whitespace-pre-wrap text-[11px] leading-relaxed">
                        {selectedItem.bodyText || "N/A"}
                      </p>
                      {selectedItem.mediaUrl && (
                        <div className="pt-1">
                          <a
                            href={selectedItem.mediaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block text-[10px] font-bold text-blue-600 underline"
                          >
                            Open Attached Media ↗
                          </a>
                        </div>
                      )}
                      <div
                        className={`text-[9px] text-right font-bold font-mono mt-1 ${
                          String(selectedItem.status || "").toUpperCase() ===
                          "FAILED"
                            ? "text-red-600"
                            : "text-indigo-600"
                        }`}
                      >
                        {String(selectedItem.status || "").toUpperCase() ===
                        "FAILED"
                          ? "✕ FAILED"
                          : `✓✓ ${selectedItem.status}`}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t text-[11px] space-y-1 font-mono text-gray-600">
                <div>
                  <strong>Recipient:</strong> {selectedItem.number || "N/A"}
                </div>
                <div>
                  <strong>Status:</strong>{" "}
                  <span
                    className={`font-bold ${
                      String(selectedItem.status || "").toUpperCase() ===
                      "FAILED"
                        ? "text-red-600"
                        : "text-indigo-700"
                    }`}
                  >
                    {selectedItem.status}
                  </span>
                </div>
                {String(selectedItem.status || "").toUpperCase() ===
                  "FAILED" && (
                  <div className="bg-red-50 border border-red-200 text-red-700 p-2 rounded-lg font-sans text-[10px]">
                    {extractErrorParts(selectedItem).code && (
                      <div className="font-bold font-mono">
                        Error Code: {extractErrorParts(selectedItem).code}
                      </div>
                    )}
                    <div>
                      Reason: {extractErrorParts(selectedItem).reason}
                    </div>
                  </div>
                )}
                <div>
                  <strong>Timestamp:</strong>{" "}
                  <span className="text-gray-800">
                    {selectedItem.createdAt
                      ? new Date(selectedItem.createdAt).toLocaleString("en-IN")
                      : "N/A"}
                  </span>
                </div>
                <div>
                  <strong>Cost:</strong> ₹{formatCost4(selectedItem.cost)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* PAGINATION & ROWS PER PAGE CONTROLS BAR */}
        <div className="bg-gray-50 border-t p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center space-x-2">
            <span className="text-gray-600 font-medium">
              Showing{" "}
              {paginatedData.length > 0
                ? (currentPage - 1) * rowsPerPage + 1
                : 0}{" "}
              to {Math.min(currentPage * rowsPerPage, activeDataset.length)} of{" "}
              {activeDataset.length} entries
            </span>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="border rounded-lg px-2 py-1 bg-white font-bold text-gray-700 focus:outline-none cursor-pointer"
            >
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
              <option value={200}>200 per page</option>
            </select>
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 border rounded-lg bg-white font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Previous
            </button>
            <span className="px-3 py-1.5 font-bold text-gray-800">
              Page {currentPage} of {totalPages || 1}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages || totalPages === 0}
              className="px-3 py-1.5 border rounded-lg bg-white font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* VIEW DETAILS — DELIVERY STATUS REPORT MODAL */}
      {showDetailsModal && detailsCampaign && (() => {
        const bd = getCampaignBreakdown(detailsCampaign);
        const denom = Math.max(bd.total, 1);
        const pct = (val: number) => `${((val / denom) * 100).toFixed(1)}%`;

        const segments = [
          { label: "Read", count: bd.read, color: "#1d4ed8" },
          { label: "Delivered", count: bd.delivered, color: "#16a34a" },
          { label: "Sent", count: bd.sent, color: "#f59e0b" },
          { label: "Submitted", count: bd.scheduled, color: "#059669" },
          { label: "Failed", count: bd.failed, color: "#dc2626" },
        ];

        let cumulative = 0;
        const gradientStops = segments
          .filter((s) => s.count > 0)
          .map((s) => {
            const start = (cumulative / denom) * 100;
            cumulative += s.count;
            const end = (cumulative / denom) * 100;
            return `${s.color} ${start.toFixed(1)}% ${end.toFixed(1)}%`;
          });
        const pieBg =
          gradientStops.length > 0
            ? `conic-gradient(${gradientStops.join(", ")})`
            : "#e5e7eb";

        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 overflow-y-auto">
            <div className="bg-slate-50 rounded-2xl shadow-2xl max-w-6xl w-full p-5 space-y-4 border">
              {/* Top Header */}
              <div className="flex items-center justify-between border-b pb-3 bg-white p-3 rounded-xl">
                <button
                  onClick={() => setShowDetailsModal(false)}
                  className="text-gray-700 hover:text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <span>←</span>
                  <span>Delivery Status Report</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownloadCampaignCSV(detailsCampaign)}
                    className="border bg-white hover:bg-gray-50 text-gray-700 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    📥 Download
                  </button>
                  <button
                    onClick={() =>
                      fetchLiveReports(localStorage.getItem("userId") || "admin")
                    }
                    className="border bg-white hover:bg-gray-50 text-gray-700 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    🔄 Refresh
                  </button>
                  <button
                    onClick={() => setShowDetailsModal(false)}
                    className="text-gray-500 hover:text-black font-bold px-2 py-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Percentage Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                <div className="bg-emerald-600 text-white rounded-xl p-2.5 text-center shadow-xs">
                  <div className="font-bold text-xs">100.0% ({bd.total})</div>
                  <div className="text-[10px] opacity-90">Total</div>
                </div>
                <div className="bg-white border rounded-xl p-2.5 text-center">
                  <div className="font-bold text-xs text-gray-800">
                    {pct(bd.sending)} ({bd.sending})
                  </div>
                  <div className="text-[10px] text-amber-600 font-semibold">
                    Sending
                  </div>
                </div>
                <div className="bg-white border rounded-xl p-2.5 text-center">
                  <div className="font-bold text-xs text-gray-800">
                    {pct(bd.scheduled)} ({bd.scheduled})
                  </div>
                  <div className="text-[10px] text-gray-600 font-semibold">
                    Submitted
                  </div>
                </div>
                <div className="bg-white border rounded-xl p-2.5 text-center">
                  <div className="font-bold text-xs text-gray-800">
                    {pct(bd.sent)} ({bd.sent})
                  </div>
                  <div className="text-[10px] text-blue-600 font-semibold">
                    ✓ Sent
                  </div>
                </div>
                <div className="bg-white border rounded-xl p-2.5 text-center">
                  <div className="font-bold text-xs text-gray-800">
                    {pct(bd.delivered)} ({bd.delivered})
                  </div>
                  <div className="text-[10px] text-emerald-600 font-semibold">
                    ✓✓ Delivered
                  </div>
                </div>
                <div className="bg-white border rounded-xl p-2.5 text-center">
                  <div className="font-bold text-xs text-gray-800">
                    {pct(bd.read)} ({bd.read})
                  </div>
                  <div className="text-[10px] text-sky-600 font-semibold">
                    ✓✓ Read
                  </div>
                </div>
                <div className="bg-white border rounded-xl p-2.5 text-center">
                  <div className="font-bold text-xs text-gray-800">
                    {pct(bd.replied)} ({bd.replied})
                  </div>
                  <div className="text-[10px] text-indigo-600 font-semibold">
                    ↩ Replied
                  </div>
                </div>
                <div className="bg-white border rounded-xl p-2.5 text-center">
                  <div className="font-bold text-xs text-gray-800">
                    {pct(bd.failed)} ({bd.failed})
                  </div>
                  <div className="text-[10px] text-red-600 font-semibold">
                    ✕ Failed
                  </div>
                </div>
              </div>

              {/* 3-Column Main Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left: Campaign Details */}
                <div className="lg:col-span-3 bg-white rounded-xl border p-4 space-y-3">
                  <div className="font-bold text-gray-800 border-b pb-2">
                    Campaign Details
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="text-[10px] text-gray-400">
                        Campaign Name
                      </div>
                      <div className="font-bold text-gray-800">
                        {detailsCampaign.campaignInfo}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-gray-400">
                        Campaign Type
                      </div>
                      <div className="font-semibold text-gray-700">Normal</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-gray-400">
                        Template Name
                      </div>
                      <div className="font-semibold text-emerald-700 break-all">
                        {detailsCampaign.templateInfo}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-gray-400">Channel</div>
                      <div className="font-mono text-gray-700">
                        {detailsCampaign.channel}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-gray-400">
                        Created At
                      </div>
                      <div className="font-mono text-gray-700">
                        {detailsCampaign.date}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Center: Status KPIs + Pie Chart */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">Status</div>
                      <div className="mt-1 inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">
                        {detailsCampaign.status}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">Audience</div>
                      <div className="mt-1 font-bold text-sm text-gray-800">
                        {bd.total}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">
                        Total Credit Usage
                      </div>
                      <div className="mt-1 font-bold text-sm text-gray-800 font-mono">
                        ₹{formatCost4(bd.totalCredit)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">Sending</div>
                      <div className="mt-1 font-bold text-amber-600">
                        {bd.sending}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">Sent</div>
                      <div className="mt-1 font-bold text-gray-800">
                        {bd.sent}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">Delivered</div>
                      <div className="mt-1 font-bold text-emerald-600">
                        {bd.delivered}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">Read</div>
                      <div className="mt-1 font-bold text-sky-600">
                        {bd.read}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">Failed</div>
                      <div className="mt-1 font-bold text-red-600">
                        {bd.failed}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border p-3 text-center">
                      <div className="text-[10px] text-gray-400">Scheduled</div>
                      <div className="mt-1 font-bold text-indigo-600">
                        {bd.scheduled}
                      </div>
                    </div>
                  </div>

                  {/* Pie Chart Card */}
                  <div className="bg-white rounded-xl border p-4">
                    <div className="text-center font-bold text-gray-700 mb-3">
                      Delivery Status Distribution
                    </div>
                    <div className="flex items-center justify-center gap-8">
                      <div
                        className="w-36 h-36 rounded-full border shadow-inner"
                        style={{ background: pieBg }}
                      />
                      <div className="space-y-1.5 text-[11px]">
                        {segments.map((s) => (
                          <div key={s.label} className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full inline-block"
                              style={{ backgroundColor: s.color }}
                            />
                            <span className="text-gray-600">
                              {s.label}: <strong>{s.count}</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: WhatsApp Message Preview */}
                <div className="lg:col-span-3 bg-white rounded-xl border overflow-hidden flex flex-col">
                  <div className="bg-emerald-800 text-white px-3 py-2.5 font-bold text-xs flex items-center justify-between">
                    <span>← WhatsApp</span>
                    <span>⋮</span>
                  </div>
                  <div className="p-3 bg-[#efeae2] flex-1">
                    <div className="bg-white rounded-xl p-3 shadow-xs space-y-2 text-[11px]">
                      <div className="font-bold text-emerald-800">
                        {detailsCampaign.templateInfo}
                      </div>
                      <p className="whitespace-pre-wrap text-gray-800 leading-relaxed">
                        {bd.bodyText}
                      </p>
                      {bd.mediaUrl && (
                        <a
                          href={bd.mediaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 underline text-[10px] block"
                        >
                          View Media ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* RESEND CAMPAIGN — PENDING MESSAGE DETAILS / REPUSH MODAL */}
      {resendCampaign && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-5 border">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-bold text-gray-800 text-sm">
                Pending Message Details
              </h3>
              <button
                onClick={() => setResendCampaign(null)}
                className="text-gray-400 hover:text-gray-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Campaign Summary */}
            <div className="space-y-2">
              <div className="font-bold text-gray-800 text-xs flex items-center gap-1.5">
                <span>📢</span>
                <span>Campaign Summary</span>
              </div>
              <div className="grid grid-cols-3 gap-4 bg-gray-50 p-3.5 rounded-xl border text-xs">
                <div>
                  <div className="text-[10px] text-gray-400">Campaign Name</div>
                  <div className="font-bold text-gray-800 mt-0.5">
                    {resendCampaign.campaignInfo}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-400">Channel</div>
                  <div className="font-semibold text-gray-700 mt-0.5">
                    {resendCampaign.channel}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-400">Template Name</div>
                  <div className="font-semibold text-emerald-600 mt-0.5 break-all">
                    {resendCampaign.templateInfo}
                  </div>
                </div>
              </div>
            </div>

            {/* Campaign Delivery Status Selection Table */}
            <div className="space-y-2">
              <div className="font-bold text-gray-800 text-xs flex items-center gap-1.5">
                <span>📊</span>
                <span>Campaign Delivery Status</span>
              </div>
              <div className="border rounded-xl overflow-hidden">
                <table className="w-full text-center text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b text-gray-500 font-bold text-[10px] uppercase">
                      <th className="p-2.5">STATUS</th>
                      <th className="p-2.5">ERRORCODE</th>
                      <th className="p-2.5">COUNT</th>
                      <th className="p-2.5">SELECT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {resendStatusGroups.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-4 text-gray-400">
                          No recipient logs found for this campaign.
                        </td>
                      </tr>
                    ) : (
                      resendStatusGroups.map((grp) => {
                        const checked = selectedRepushKeys.includes(grp.key);
                        return (
                          <tr key={grp.key} className="hover:bg-gray-50">
                            <td className="p-2.5">
                              <span className="px-2 py-0.5 rounded bg-gray-100 font-bold text-[10px] text-gray-700">
                                {grp.status}
                              </span>
                            </td>
                            <td className="p-2.5 font-mono text-gray-500">
                              {grp.errorCode || "—"}
                            </td>
                            <td className="p-2.5 font-bold">{grp.count}</td>
                            <td className="p-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedRepushKeys((prev) => [
                                      ...prev,
                                      grp.key,
                                    ]);
                                  } else {
                                    setSelectedRepushKeys((prev) =>
                                      prev.filter((k) => k !== grp.key)
                                    );
                                  }
                                }}
                                className="w-4 h-4 accent-emerald-600 cursor-pointer"
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Repush Campaign Footer */}
            <div className="space-y-2 pt-1">
              <div className="font-bold text-emerald-600 text-xs flex items-center gap-1.5">
                <span>🔄</span>
                <span>Repush Campaign</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Select WABA Number
                  </label>
                  <select
                    value={resendWabaId}
                    onChange={(e) => setResendWabaId(e.target.value)}
                    className="w-full border rounded-xl p-2 bg-white text-xs font-mono"
                  >
                    {wabaChannels.map((acc, idx) => (
                      <option key={idx} value={acc.wabaId}>
                        {acc.displayPhone || acc.displayName || acc.wabaId}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-600">
                    Total Selected:{" "}
                    <strong className="text-gray-900">
                      {selectedRepushCount} messages
                    </strong>
                  </span>
                  <button
                    disabled={resending || selectedRepushCount === 0}
                    onClick={handleRepushSelected}
                    className="bg-sky-500 hover:bg-sky-600 text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer disabled:opacity-50"
                  >
                    {resending ? "Repushing..." : "✈ Repush Selected"}
                  </button>
                </div>
              </div>
            </div>

            {resendMessage && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-3 rounded-xl text-xs font-mono">
                {resendMessage}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CTA REPORT MODAL */}
      {showCtaModal && ctaCampaign && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-5 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-bold text-gray-800 text-sm">
                CTA Report — {ctaCampaign.campaignInfo}
              </h3>
              <button
                onClick={() => setShowCtaModal(false)}
                className="text-gray-500 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleDownloadCtaCSV}
                className="border bg-white hover:bg-gray-50 text-gray-700 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer"
              >
                📥 Download
              </button>
            </div>

            <div className="max-h-80 overflow-auto border rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b text-gray-600 font-bold text-[10px] uppercase">
                    <th className="p-2.5">DATETIME</th>
                    <th className="p-2.5">SENDER NUMBER</th>
                    <th className="p-2.5">WABA NUMBER</th>
                    <th className="p-2.5">RESPONSE TEXT</th>
                    <th className="p-2.5">TEMPLATE NAME</th>
                    <th className="p-2.5">PROFILE NAME</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {loadingCta ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-gray-400">
                        Loading CTA interactions...
                      </td>
                    </tr>
                  ) : ctaRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-gray-400">
                        No data found
                      </td>
                    </tr>
                  ) : (
                    ctaRows.map((row: any, i: number) => (
                      <tr key={row.id || i}>
                        <td className="p-2.5 font-mono">
                          {row.datetime || row.createdAt || "N/A"}
                        </td>
                        <td className="p-2.5 font-mono">
                          {row.senderNumber || row.from || "N/A"}
                        </td>
                        <td className="p-2.5 font-mono">
                          {row.wabaNumber || ctaCampaign.channel || "N/A"}
                        </td>
                        <td className="p-2.5">
                          {row.responseText || row.buttonText || "N/A"}
                        </td>
                        <td className="p-2.5 font-mono">
                          {row.templateName || ctaCampaign.templateInfo || "N/A"}
                        </td>
                        <td className="p-2.5">{row.profileName || "N/A"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center text-[11px] text-gray-500 pt-1">
              <span>Showing 1 to {ctaRows.length} of {ctaRows.length} records</span>
              <button
                onClick={() => setShowCtaModal(false)}
                className="bg-gray-100 text-gray-700 font-bold px-4 py-1.5 rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}