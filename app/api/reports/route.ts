export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";
import { resolveCategoryRate } from "@/lib/billingDeduction";

function formatIST(dateInput: Date | string | null) {
  if (!dateInput) return "N/A";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "N/A";
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function normalizeCost(val: unknown): { numeric: number; formatted: string } {
  const num = Number(val ?? 0);
  const safeNum = Number.isFinite(num) ? Number(num.toFixed(4)) : 0;
  return {
    numeric: safeNum,
    formatted: safeNum.toFixed(4),
  };
}

function inferCategoryFromLog(log: any): string {
  const tpl = String(log?.templateName || "").toUpperCase();
  const cmp = String(log?.campaignName || "").toUpperCase();
  const cat = String(
    log?.category || log?.messageCategory || ""
  ).toUpperCase();

  if (
    cat === "UTILITY" ||
    tpl.includes("UTILITY") ||
    tpl.includes("ADDRESS")
  ) {
    return "UTILITY";
  }
  if (
    cat === "SERVICE" ||
    tpl.includes("SERVICE") ||
    tpl.startsWith("FLOW_") ||
    cmp.includes("SERVICE") ||
    cmp.includes("DIRECT_CHAT") ||
    cmp.includes("FLOW")
  ) {
    return "SERVICE";
  }
  if (
    cat === "AUTHENTICATION" ||
    cat === "AUTH" ||
    tpl.includes("OTP") ||
    tpl.includes("AUTH")
  ) {
    return "AUTHENTICATION";
  }
  return "MARKETING";
}

function parseMetaError(rawError: unknown, status?: string | null) {
  const isFailed = String(status || "").toUpperCase() === "FAILED";
  if (!isFailed && !rawError) {
    return { errorCode: "", errorReason: "", errorDisplay: "N/A" };
  }

  let parsedObj: any = null;
  let rawStr = "";

  if (typeof rawError === "string") {
    rawStr = rawError.trim();
    if (rawStr.startsWith("{") || rawStr.startsWith("[")) {
      try {
        parsedObj = JSON.parse(rawStr);
      } catch {
        parsedObj = null;
      }
    }
  } else if (typeof rawError === "object" && rawError !== null) {
    parsedObj = rawError;
    try {
      rawStr = JSON.stringify(rawError);
    } catch {
      rawStr = "";
    }
  }

  const metaErr = parsedObj?.error || parsedObj || null;
  let code =
    metaErr?.code || metaErr?.error_code || parsedObj?.errorCode || "";

  let reason =
    metaErr?.message ||
    metaErr?.error_data?.details ||
    metaErr?.title ||
    parsedObj?.errorReason ||
    rawStr ||
    "";

  if (!code && rawStr) {
    const codeMatch = rawStr.match(/\b(13\d{3}|10\d{2}|200|368|80007)\b/);
    if (codeMatch) {
      code = codeMatch[1];
    }
  }

  const cleanCode =
    String(code || "").trim() || (isFailed ? "META_FAILED" : "");
  const cleanReason =
    String(reason || "").trim() ||
    (isFailed ? "Meta delivery failed" : "N/A");

  const errorDisplay =
    !isFailed && !rawError
      ? "N/A"
      : cleanCode && !cleanReason.includes(cleanCode)
        ? `[Error ${cleanCode}] ${cleanReason}`
        : cleanReason;

  return {
    errorCode: cleanCode,
    errorReason: cleanReason,
    errorDisplay,
  };
}

function classifyLog(log: any) {
  const campaignName = String(log.campaignName || "");
  const statusUpper = String(log.status || "").toUpperCase();
  const templateUpper = String(log.templateName || "").toUpperCase();
  const errStr = String(log.errorDetails || "").toUpperCase();
  const rawObj = log as any;

  const isFlow =
    templateUpper.startsWith("FLOW_") ||
    String(rawObj.messageType || "").toLowerCase() === "flow" ||
    String(rawObj.messageType || "").toLowerCase() === "flow_response";

  const isApi =
    Boolean(rawObj.isApi) ||
    String(rawObj.source || rawObj.channelType || "").toUpperCase() === "API" ||
    campaignName.toUpperCase().startsWith("API_");

  const isScheduled =
    Boolean(rawObj.isScheduled) ||
    Boolean(rawObj.scheduledAt) ||
    String(rawObj.deliveryType || rawObj.mode || "").toUpperCase() ===
      "SCHEDULED" ||
    statusUpper === "SCHEDULED" ||
    campaignName.toUpperCase().startsWith("SCHED_");

  const isFallback =
    Boolean(rawObj.isFallback) ||
    String(
      rawObj.category || rawObj.messageType || rawObj.type || ""
    ).toUpperCase() === "FALLBACK" ||
    campaignName.toUpperCase().includes("FALLBACK") ||
    errStr.includes("FALLBACK");

  // Flow campaigns belong in Campaign & Delivery reports, not Service chat
  const isService =
    !isFallback &&
    !isFlow &&
    (String(
      rawObj.category || rawObj.messageType || rawObj.type || ""
    ).toUpperCase() === "SERVICE" ||
      String(rawObj.messageType || rawObj.type || "").toUpperCase() ===
        "INBOUND" ||
      campaignName.toUpperCase().includes("SERVICE") ||
      campaignName.toUpperCase().includes("DIRECT_CHAT") ||
      templateUpper.includes("SERVICE"));

  return { isApi, isScheduled, isFallback, isService, isFlow };
}

function parseLocalDateBound(dateStr: string, endOfDay: boolean) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    if (endOfDay) d.setHours(23, 59, 59, 999);
    else d.setHours(0, 0, 0, 0);
    return d;
  }
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (endOfDay) d.setHours(23, 59, 59, 999);
  else d.setHours(0, 0, 0, 0);
  return d;
}

function buildDateFilter(
  dateRange: string,
  startDateParam: string | null,
  endDateParam: string | null
) {
  if (dateRange === "Today") {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return { gte: startOfDay };
  }
  if (dateRange === "Yesterday") {
    const startOfYesterday = new Date();
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    startOfYesterday.setHours(0, 0, 0, 0);
    const endOfYesterday = new Date();
    endOfYesterday.setHours(0, 0, 0, 0);
    return { gte: startOfYesterday, lt: endOfYesterday };
  }
  if (dateRange === "Last 7 Days") {
    const last7Days = new Date();
    last7Days.setDate(last7Days.getDate() - 7);
    last7Days.setHours(0, 0, 0, 0);
    return { gte: last7Days };
  }
  if (dateRange === "Last 30 Days") {
    const last30Days = new Date();
    last30Days.setDate(last30Days.getDate() - 30);
    last30Days.setHours(0, 0, 0, 0);
    return { gte: last30Days };
  }
  if (dateRange === "Custom" && startDateParam && endDateParam) {
    const start = parseLocalDateBound(startDateParam, false);
    if (!start) return null;
    const end = parseLocalDateBound(endDateParam, true);
    if (!end) return null;
    return { gte: start, lte: end };
  }
  return null;
}

export async function GET(req: Request) {
  try {
    await headers();

    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get("userId")?.trim() || "";
    const statusFilter = searchParams.get("status")?.trim() || "";
    const dateRange = searchParams.get("dateRange") || "All";
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");

    const ownerWhere = getOwnerWhere(tenant);
    const scopedWhere: any = { ...ownerWhere };

    if (
      requestedUserId &&
      requestedUserId !== "ALL" &&
      requestedUserId !== "undefined" &&
      requestedUserId !== "null"
    ) {
      if (
        !tenant.isSuperAdmin &&
        !tenant.allowedUserIds?.includes(requestedUserId)
      ) {
        return NextResponse.json(
          { success: false, error: "Access denied for requested user" },
          { status: 403 }
        );
      }
      scopedWhere.userId = requestedUserId;
    }

    const rateUserIds = Array.from(
      new Set(
        [
          ...(Array.isArray(tenant.allowedUserIds) ? tenant.allowedUserIds : []),
          tenant.userId,
          requestedUserId,
        ].filter(Boolean)
      )
    );

    const [wabaAccounts, users, templates] = await Promise.all([
      prisma.wabaAccount.findMany({
        where: scopedWhere,
        select: {
          id: true,
          wabaId: true,
          phoneNumberId: true,
          displayPhone: true,
          displayName: true,
          userId: true,
        },
      }),
      prisma.user.findMany({
        ...(rateUserIds.length > 0 && !tenant.isSuperAdmin
          ? { where: { id: { in: rateUserIds } } }
          : {}),
        select: {
          id: true,
          perMsgRate: true,
          utilityRate: true,
          serviceRate: true,
          authRate: true,
        },
      }),
      prisma.whatsAppTemplate.findMany({
        ...(tenant.isSuperAdmin ? {} : { where: scopedWhere }),
        select: {
          name: true,
          category: true,
          userId: true,
        },
      }),
    ]);

    const userRateMap = new Map<string, any>();
    for (const u of users) {
      userRateMap.set(u.id, u);
    }

    const tplCatMap = new Map<string, string>();
    for (const t of templates) {
      if (t.category) {
        tplCatMap.set(
          `${t.userId || ""}::${String(t.name || "").trim()}`,
          String(t.category).toUpperCase()
        );
        tplCatMap.set(
          `::${String(t.name || "").trim()}`,
          String(t.category).toUpperCase()
        );
      }
    }

    const resolveEffectiveCost = (log: any) => {
      const statusUpper = String(log?.status || "").toUpperCase();
      if (statusUpper === "FAILED") {
        return normalizeCost(0);
      }

      const rawCost = normalizeCost(log?.cost);
      if (rawCost.numeric > 0) {
        return rawCost;
      }

      if (statusUpper === "DELIVERED" || statusUpper === "READ") {
        const uid = String(log?.userId || tenant.userId || "");
        const uObj = userRateMap.get(uid) || {};
        const tplName = String(log?.templateName || "").trim();
        const category =
          tplCatMap.get(`${uid}::${tplName}`) ||
          tplCatMap.get(`::${tplName}`) ||
          inferCategoryFromLog(log);

        return normalizeCost(resolveCategoryRate(uObj, category));
      }

      return normalizeCost(0);
    };

    const createdAtFilter = buildDateFilter(
      dateRange,
      startDateParam,
      endDateParam
    );

    const whereClause: any = {
      ...scopedWhere,
      campaignName: {
        not: "Direct_Chat_Campaign",
      },
    };

    if (
      statusFilter &&
      statusFilter !== "All" &&
      statusFilter !== "All Status"
    ) {
      whereClause.status = { equals: statusFilter, mode: "insensitive" };
    }

    if (createdAtFilter) {
      whereClause.createdAt = createdAtFilter;
    }

    const messageLogs = await prisma.campaignLog.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 5000,
    });

    const mapDetailedRow = (
      log: any,
      interfaceType = "Web",
      templateType = "Utility"
    ) => {
      const sentStr = formatIST(log.sentAt || log.createdAt);
      const deliveredStr = log.deliveredAt
        ? formatIST(log.deliveredAt)
        : "Pending";
      const readStr = log.readAt ? formatIST(log.readAt) : "N/A";
      const errInfo = parseMetaError(log.errorDetails, log.status);
      const isFailed = String(log.status || "").toUpperCase() === "FAILED";
      const costInfo = resolveEffectiveCost(log);

      const ackBase = `Sent On: ${sentStr} | Delivery On: ${deliveredStr} | Read On: ${readStr}`;
      const acknowledgement = isFailed
        ? `${ackBase} | Failed: ${errInfo.errorDisplay}`
        : ackBase;

      return {
        id: log.id,
        date: sentStr,
        campaignName: log.campaignName,
        campaignInfo: log.campaignName,
        channel: log.channel,
        channelId: log.phoneNumberId || "",
        number: log.recipient,
        status: log.status,
        messageId: log.messageId || "N/A",
        acknowledgement,
        interfaceType,
        templateType,
        templateName: log.templateName,
        bodyText: log.bodyText || `Campaign: ${log.campaignName}`,
        mediaUrl: log.mediaUrl || null,
        cost: costInfo.formatted,
        costValue: costInfo.numeric,
        errorCode: errInfo.errorCode,
        errorReason: errInfo.errorReason,
        errorDetails: errInfo.errorDisplay,
        error: errInfo.errorDisplay,
        createdAt: log.createdAt,
      };
    };

    const normalDeliveryRaw: any[] = [];
    const scheduledRaw: any[] = [];
    const apiRaw: any[] = [];
    const serviceRaw: any[] = [];
    const fallbackRaw: any[] = [];
    const campaignRaw: any[] = [];

    let flowLogCount = 0;
    let flowLogSpend = 0;

    for (const log of messageLogs) {
      const cls = classifyLog(log);

      if (cls.isFlow) {
        flowLogCount += 1;
        flowLogSpend += normalizeCost(log?.cost).numeric;
      }

      if (cls.isFallback) {
        fallbackRaw.push(log);
      } else if (cls.isService) {
        serviceRaw.push(log);
      }

      if (cls.isApi) {
        apiRaw.push(log);
      }

      if (cls.isScheduled) {
        scheduledRaw.push(log);
      }

      if (
        !cls.isScheduled &&
        !cls.isApi &&
        !cls.isService &&
        !cls.isFallback
      ) {
        normalDeliveryRaw.push(log);
      }

      if (!cls.isApi && !cls.isService && !cls.isFallback) {
        campaignRaw.push(log);
      }
    }

    try {
      const chatWhere: any = {
        direction: "OUTBOUND",
        chatSession: scopedWhere,
        AND: [
          {
            NOT: {
              messageCategory: {
                in: [
                  "CAMPAIGN",
                  "campaign",
                  "MARKETING",
                  "marketing",
                  "UTILITY",
                  "utility",
                  "AUTHENTICATION",
                  "authentication",
                  "TEMPLATE",
                  "template",
                ],
              },
            },
          },
        ],
      };

      if (
        statusFilter &&
        statusFilter !== "All" &&
        statusFilter !== "All Status"
      ) {
        chatWhere.status = { equals: statusFilter, mode: "insensitive" };
      }

      if (createdAtFilter) {
        chatWhere.createdAt = createdAtFilter;
      }

      const chatServiceMessages = await prisma.chatMessage.findMany({
        where: chatWhere,
        include: {
          chatSession: {
            select: {
              customerPhone: true,
              customerName: true,
              channel: true,
              phoneNumberId: true,
              userId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5000,
      });

      const existingMsgIds = new Set(
        serviceRaw.map((r) => String(r.messageId || r.id))
      );

      for (const cm of chatServiceMessages) {
        const msgKey = String(cm.wabaMessageId || cm.id);
        if (existingMsgIds.has(msgKey)) continue;
        existingMsgIds.add(msgKey);

        const sess = cm.chatSession;
        const cleanPhoneId = String(sess?.phoneNumberId || "").replace(
          /^PHONE_/,
          ""
        );
        const matchedAccount = wabaAccounts.find(
          (acc) =>
            (cleanPhoneId &&
              String(acc.phoneNumberId || "").replace(/^PHONE_/, "") ===
                cleanPhoneId) ||
            (sess?.channel &&
              (acc.displayPhone === sess.channel ||
                acc.displayName === sess.channel))
        );

        const resolvedChannel =
          matchedAccount?.displayName ||
          matchedAccount?.displayPhone ||
          sess?.channel ||
          cleanPhoneId ||
          "WhatsApp Channel";

        const msgTypeLabel = String(cm.messageType || "text").toUpperCase();
        const catUpper = String(cm.messageCategory || "DIRECT").toUpperCase();
        const sourceLabel =
          catUpper === "SERVICE" ? "Live Chat Service" : "Direct Chat";

        serviceRaw.push({
          id: cm.id,
          userId: sess?.userId || "",
          campaignName: `${sourceLabel} (${msgTypeLabel})`,
          channel: resolvedChannel,
          phoneNumberId: cleanPhoneId,
          recipient: sess?.customerPhone || "N/A",
          status: String(cm.status || "SENT").toUpperCase(),
          messageId: cm.wabaMessageId || cm.id,
          templateName: `${catUpper}_${msgTypeLabel}`,
          bodyText: cm.messageBody || `[${msgTypeLabel}]`,
          mediaUrl: cm.mediaUrl || null,
          cost: typeof cm.cost === "number" ? cm.cost : 0,
          errorDetails: (cm as any).errorDetails || null,
          sentAt: cm.createdAt,
          createdAt: cm.createdAt,
        });
      }

      serviceRaw.sort(
        (a, b) =>
          new Date(b.sentAt || b.createdAt).getTime() -
          new Date(a.sentAt || a.createdAt).getTime()
      );
    } catch (chatErr) {
      console.error(
        "[Reports] Failed to merge live chat & direct chat logs:",
        chatErr
      );
    }

    const scheduleDeliveries = scheduledRaw.map((l) =>
      mapDetailedRow(l, "Scheduler", "Utility")
    );
    const deliveryLogs = [
      ...normalDeliveryRaw.map((l) => mapDetailedRow(l, "Web", "Utility")),
      ...scheduleDeliveries,
    ].sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime()
    );
    const apiLogs = apiRaw.map((l) => mapDetailedRow(l, "API", "Utility"));
    const serviceLogs = serviceRaw.map((l) =>
      mapDetailedRow(l, "Direct / Service Chat", "Service")
    );
    const fallbackLogs = fallbackRaw.map((l) =>
      mapDetailedRow(l, "Fallback", "Fallback")
    );

    const scheduleMap: Record<string, any> = {};
    scheduledRaw.forEach((log) => {
      const key = `${log.userId || ""}__${log.campaignName}__${log.channel}`;
      const errInfo = parseMetaError(log.errorDetails, log.status);
      const rowCost = resolveEffectiveCost(log).numeric;
      if (!scheduleMap[key]) {
        const scheduleTimeStr = log.sentAt
          ? formatIST(log.sentAt)
          : formatIST(log.createdAt);
        scheduleMap[key] = {
          id: log.id,
          campaignInfo: log.campaignName,
          templateName: log.templateName,
          channel: log.channel,
          status: log.status,
          totalCount: 0,
          cost: 0,
          scheduledAt: scheduleTimeStr,
          date: scheduleTimeStr,
          errorCode: errInfo.errorCode,
          errorReason: errInfo.errorReason,
          errorDetails: errInfo.errorDisplay,
          error: errInfo.errorDisplay,
          createdAt: log.sentAt || log.createdAt,
        };
      }
      scheduleMap[key].totalCount += 1;
      scheduleMap[key].cost += rowCost;
    });

    const scheduleReports = Object.values(scheduleMap)
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
      )
      .map((s) => {
        const costInfo = normalizeCost(s.cost);
        return {
          ...s,
          cost: costInfo.formatted,
          costValue: costInfo.numeric,
        };
      });

    const campaignMap: Record<string, any> = {};
    campaignRaw.forEach((log) => {
      const key = `${log.userId || ""}__${log.campaignName}`;
      const errInfo = parseMetaError(log.errorDetails, log.status);
      const rowCost = resolveEffectiveCost(log).numeric;
      const st = String(log.status || "").toUpperCase();

      if (!campaignMap[key]) {
        campaignMap[key] = {
          id: log.id,
          date: formatIST(log.createdAt),
          campaignInfo: log.campaignName,
          templateInfo: log.templateName,
          templateName: log.templateName,
          bodyText: log.bodyText || `Campaign: ${log.campaignName}`,
          channel: log.channel,
          cost: 0,
          totalCount: 0,
          sentCount: 0,
          deliveredCount: 0,
          readCount: 0,
          failedCount: 0,
          status: st === "SCHEDULED" ? "SCHEDULED" : "COMPLETED",
          errorCode: errInfo.errorCode,
          errorReason: errInfo.errorReason,
          error: errInfo.errorDisplay,
          errorDetails: errInfo.errorDisplay,
          createdAt: log.createdAt,
        };
      }
      campaignMap[key].totalCount += 1;
      campaignMap[key].cost += rowCost;
      if (["SENT", "DELIVERED", "READ"].includes(st)) {
        campaignMap[key].sentCount += 1;
      }
      if (["DELIVERED", "READ"].includes(st)) {
        campaignMap[key].deliveredCount += 1;
      }
      if (st === "READ") {
        campaignMap[key].readCount += 1;
      }
      if (st === "FAILED") {
        campaignMap[key].failedCount += 1;
      }
    });

    const campaignReports = Object.values(campaignMap)
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
      )
      .map((c) => {
        const costInfo = normalizeCost(c.cost);
        return {
          ...c,
          cost: costInfo.formatted,
          costValue: costInfo.numeric,
        };
      });

    const buildStats = (rows: any[]) => ({
      total: rows.length,
      sent: rows.filter((l) =>
        ["SENT", "DELIVERED", "READ"].includes(
          String(l.status || "").toUpperCase()
        )
      ).length,
      delivered: rows.filter((l) =>
        ["DELIVERED", "READ"].includes(String(l.status || "").toUpperCase())
      ).length,
      read: rows.filter((l) => String(l.status || "").toUpperCase() === "READ")
        .length,
      failed: rows.filter(
        (l) => String(l.status || "").toUpperCase() === "FAILED"
      ).length,
      scheduled: rows.filter(
        (l) => String(l.status || "").toUpperCase() === "SCHEDULED"
      ).length,
    });

    return NextResponse.json(
      {
        success: true,
        userId: requestedUserId || tenant.userId,
        campaigns: campaignReports,
        deliveries: deliveryLogs,
        schedules: scheduleReports,
        scheduleDeliveries,
        apis: apiLogs,
        services: serviceLogs,
        fallbacks: fallbackLogs,
        wabaAccounts,
        flowSummary: {
          count: flowLogCount,
          spend: Number(flowLogSpend.toFixed(4)),
        },
        stats: buildStats(normalDeliveryRaw),
        tabStats: {
          delivery: buildStats(normalDeliveryRaw),
          campaign: buildStats(campaignRaw),
          schedule: buildStats(scheduledRaw),
          api: buildStats(apiRaw),
          service: buildStats(serviceRaw),
          fallback: buildStats(fallbackRaw),
        },
      },
      {
        headers: {
          "Cache-Control":
            "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  } catch (error: any) {
    console.error("Reports API Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message,
        campaigns: [],
        deliveries: [],
        schedules: [],
        scheduleDeliveries: [],
        apis: [],
        services: [],
        fallbacks: [],
        wabaAccounts: [],
      },
      { status: 500 }
    );
  }
}