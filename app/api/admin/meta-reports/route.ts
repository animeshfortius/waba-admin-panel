export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const JWT_SECRET =
  process.env.JWT_SECRET || "fortius-super-secret-waba-key-2026";
const GRAPH_VERSION = "v21.0";
const FREE_SERVICE_QUOTA_LIMIT = 1000;

type ActorRole =
  | "SUPER_ADMIN"
  | "WHITE_LABEL_RESELLER"
  | "RESELLER"
  | "USER";

function normalizeRole(rawRole?: string | null): ActorRole {
  const upper = String(rawRole || "USER").trim().toUpperCase();
  if (
    upper === "WHITE_LABEL_RESELLER" ||
    upper === "WHITE_LABEL" ||
    upper === "WHITELABEL"
  ) {
    return "WHITE_LABEL_RESELLER";
  }
  if (upper === "RESELLER") return "RESELLER";
  if (upper === "SUPER_ADMIN" || upper === "ADMIN") return "SUPER_ADMIN";
  return "USER";
}

function resolveUserBalance(u: any): number {
  const actual = Number(u?.actualBalance ?? 0);
  const wallet = Number(u?.walletBalance ?? 0);
  const virtualBal = Number(u?.virtualBalance ?? 0);

  if (Number.isFinite(actual) && actual !== 0) return actual;
  if (Number.isFinite(wallet) && wallet !== 0) return wallet;
  if (Number.isFinite(virtualBal) && virtualBal !== 0) return virtualBal;
  return Number.isFinite(actual) ? actual : 0;
}

function resolveServiceUnitRate(u: any): number {
  const sRate = Number(u?.serviceRate ?? 0);
  if (Number.isFinite(sRate) && sRate > 0) return sRate;
  const pRate = Number(u?.perMsgRate ?? 0);
  if (Number.isFinite(pRate) && pRate > 0) return pRate;
  return 0;
}

async function collectDescendantIds(rootIds: string[]): Promise<string[]> {
  const collected = new Set<string>(rootIds.filter(Boolean));
  let frontier = Array.from(collected);
  let depth = 0;

  while (frontier.length > 0 && depth < 6) {
    depth += 1;
    const children = await prisma.user.findMany({
      where: {
        createdById: { in: frontier },
        role: { not: Role.SUPER_ADMIN },
      },
      select: { id: true },
    });

    const nextFrontier: string[] = [];
    for (const ch of children) {
      if (ch?.id && !collected.has(ch.id)) {
        collected.add(ch.id);
        nextFrontier.push(ch.id);
      }
    }
    frontier = nextFrontier;
  }

  return Array.from(collected);
}

async function verifyReportActor() {
  const cookieStore = await cookies();
  const token =
    cookieStore.get("token")?.value ||
    cookieStore.get("waba_token")?.value ||
    cookieStore.get("auth_token")?.value;

  if (!token) return null;

  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const userId = decoded?.userId || decoded?.id || decoded?.sub;
    if (!userId) return null;

    if (userId === "emergency-admin-id") {
      return { id: "emergency-admin-id", role: "SUPER_ADMIN" as ActorRole };
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user) return null;

    const role = normalizeRole(user.role);
    if (!["SUPER_ADMIN", "WHITE_LABEL_RESELLER", "RESELLER"].includes(role)) {
      return null;
    }

    return { id: user.id, role };
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  try {
    const actor = await verifyReportActor();
    if (!actor) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Admin or Reseller access only" },
        { status: 401 }
      );
    }

    const isSuperAdmin = actor.role === "SUPER_ADMIN";
    const { searchParams } = new URL(req.url);
    const rawDays = String(searchParams.get("days") || "7").trim().toUpperCase();
    const isAllTime = rawDays === "ALL" || rawDays === "0";
    const days = isAllTime ? 3650 : Math.max(1, Number(rawDays || 7));
    const selectedUserId = searchParams.get("userId") || "ALL";
    const liveFetch = searchParams.get("live") !== "false";
    const startParam = searchParams.get("startDate");
    const endParam = searchParams.get("endDate");

    let sinceDate = isAllTime
      ? new Date("2020-01-01T00:00:00.000Z")
      : new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    let untilDate = new Date();

    if (startParam && endParam) {
      const parsedStart = new Date(`${startParam}T00:00:00.000Z`);
      const parsedEnd = new Date(`${endParam}T23:59:59.999Z`);
      if (!isNaN(parsedStart.getTime()) && !isNaN(parsedEnd.getTime())) {
        sinceDate = parsedStart;
        untilDate = parsedEnd;
      }
    }

    const unixStart = Math.floor(sinceDate.getTime() / 1000);
    const unixEnd = Math.floor(untilDate.getTime() / 1000);
    const monthStart = new Date(
      untilDate.getFullYear(),
      untilDate.getMonth(),
      1,
      0,
      0,
      0,
      0
    );

    const allowedScopeWhere: Prisma.UserWhereInput = isSuperAdmin
      ? { role: { not: Role.SUPER_ADMIN } }
      : {
          AND: [
            { role: { not: Role.SUPER_ADMIN } },
            {
              OR: [{ id: actor.id }, { createdById: actor.id }],
            },
          ],
        };

    if (selectedUserId !== "ALL" && !isSuperAdmin) {
      const targetAllowed = await prisma.user.findFirst({
        where: {
          AND: [{ id: selectedUserId }, allowedScopeWhere],
        },
        select: { id: true },
      });
      if (!targetAllowed) {
        return NextResponse.json(
          { success: false, error: "Forbidden: User outside your account scope" },
          { status: 403 }
        );
      }
    }

    const rawUsers = await prisma.user.findMany({
      where:
        selectedUserId !== "ALL"
          ? {
              AND: [{ id: selectedUserId }, allowedScopeWhere],
            }
          : allowedScopeWhere,
      include: {
        wabaAccounts: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const scopedUsers = rawUsers.filter(
      (u: any) => String(u?.role || "").trim().toUpperCase() !== "SUPER_ADMIN"
    );

    const descendantIds =
      selectedUserId === "ALL" && !isSuperAdmin
        ? await collectDescendantIds(scopedUsers.map((u: any) => u.id))
        : scopedUsers.map((u: any) => u.id);

    const allScopedUserIds = Array.from(
      new Set([...scopedUsers.map((u: any) => u.id), ...descendantIds])
    );

    const users = scopedUsers.map((u: any) => ({
      id: u.id,
      name: u.name,
      username: u.username,
      email: u.email,
      role: u.role,
      apiKey:
        u.apiKey ||
        u.api_key ||
        u.panelApiKey ||
        (Array.isArray(u.apiKeys)
          ? u.apiKeys[0]?.key || u.apiKeys[0]?.token || ""
          : "") ||
        "",
      actualBalance: u.actualBalance,
      walletBalance: u.walletBalance,
      virtualBalance: u.virtualBalance,
      serviceRate: u.serviceRate,
      perMsgRate: u.perMsgRate,
      wabaAccounts: u.wabaAccounts || [],
    }));

    // Map WABA IDs & Phone Number IDs back to owning user so old/unassigned "admin" sessions also match
    const wabaToUserMap = new Map<string, string>();
    const phoneIdToUserMap = new Map<string, string>();
    const digitsToUserMap = new Map<string, string>();

    for (const u of users) {
      for (const w of u.wabaAccounts) {
        if (w?.wabaId) wabaToUserMap.set(String(w.wabaId).trim(), u.id);
        if (w?.phoneNumberId) {
          phoneIdToUserMap.set(String(w.phoneNumberId).trim(), u.id);
        }
        const digits = String(w?.displayPhone || "")
          .replace(/\D/g, "")
          .slice(-10);
        if (digits.length === 10) digitsToUserMap.set(digits, u.id);
      }
    }

    const resolveSessionOwnerId = (session: any): string | null => {
      if (!session) return null;
      const wId = String(session.wabaId || "").trim();
      if (wId && wabaToUserMap.has(wId)) return wabaToUserMap.get(wId)!;
      const pId = String(session.phoneNumberId || "").trim();
      if (pId && phoneIdToUserMap.has(pId)) return phoneIdToUserMap.get(pId)!;
      const chDigits = String(session.channel || "")
        .replace(/\D/g, "")
        .slice(-10);
      if (chDigits.length === 10 && digitsToUserMap.has(chDigits)) {
        return digitsToUserMap.get(chDigits)!;
      }
      const sUid = String(session.userId || "").trim();
      if (sUid && sUid !== "admin") return sUid;
      return null;
    };

    const allWabaIds = Array.from(wabaToUserMap.keys());
    const allPhoneIds = Array.from(phoneIdToUserMap.keys());

    const sessionScopeOr: Prisma.ChatSessionWhereInput[] = [];
    if (allScopedUserIds.length > 0) {
      sessionScopeOr.push({ userId: { in: allScopedUserIds } });
    }
    if (allWabaIds.length > 0) {
      sessionScopeOr.push({ wabaId: { in: allWabaIds } });
    }
    if (allPhoneIds.length > 0) {
      sessionScopeOr.push({ phoneNumberId: { in: allPhoneIds } });
    }

    const logs =
      allScopedUserIds.length > 0
        ? await prisma.campaignLog.findMany({
            where: {
              createdAt: { gte: sinceDate, lte: untilDate },
              userId: { in: allScopedUserIds },
            },
            select: {
              userId: true,
              channel: true,
              status: true,
              cost: true,
            },
          })
        : [];

    let debitTxns: any[] = [];
    if (allScopedUserIds.length > 0) {
      try {
        debitTxns = await prisma.walletTransaction.findMany({
          where: {
            userId: { in: allScopedUserIds },
            createdAt: { gte: sinceDate, lte: untilDate },
            amount: { lt: 0 },
          },
          select: {
            userId: true,
            amount: true,
            description: true,
          },
        });
      } catch {
        debitTxns = [];
      }
    }

    let allInboundChatRows: any[] = [];
    let allOutboundChatRows: any[] = [];
    if (sessionScopeOr.length > 0) {
      try {
        [allInboundChatRows, allOutboundChatRows] = await Promise.all([
          prisma.chatMessage.findMany({
            where: {
              direction: "INBOUND",
              senderType: "CUSTOMER",
              chatSession: { OR: sessionScopeOr },
            },
            select: {
              chatSessionId: true,
              messageType: true,
              messageCategory: true,
              createdAt: true,
              chatSession: {
                select: {
                  userId: true,
                  wabaId: true,
                  phoneNumberId: true,
                  channel: true,
                },
              },
            },
          }),
          prisma.chatMessage.findMany({
            where: {
              direction: "OUTBOUND",
              chatSession: { OR: sessionScopeOr },
            },
            select: {
              chatSessionId: true,
              senderType: true,
              messageType: true,
              createdAt: true,
              chatSession: {
                select: {
                  userId: true,
                  wabaId: true,
                  phoneNumberId: true,
                  channel: true,
                },
              },
            },
          }),
        ]);
      } catch {
        allInboundChatRows = [];
        allOutboundChatRows = [];
      }
    }

    const userReports = await Promise.all(
      users.map(async (u) => {
        const userLogs = logs.filter((l) => l.userId === u.id);

        const localSent = userLogs.length;
        const localDelivered = userLogs.filter((l) =>
          ["DELIVERED", "READ"].includes(String(l.status).toUpperCase())
        ).length;
        const localRead = userLogs.filter(
          (l) => String(l.status).toUpperCase() === "READ"
        ).length;
        const localFailed = userLogs.filter((l) =>
          ["FAILED", "UNDELIVERED", "ERROR"].includes(
            String(l.status).toUpperCase()
          )
        ).length;
        const logSpend = userLogs.reduce(
          (acc, item) => acc + Number(item.cost || 0),
          0
        );
        const walletDebitSpend = debitTxns
          .filter((t) => t.userId === u.id)
          .reduce((acc, t) => acc + Math.abs(Number(t.amount || 0)), 0);
        const totalSpend = logSpend > 0 ? logSpend : walletDebitSpend;

        // All-time history for this user (via userId OR linked WABA/PhoneNumberId)
        const userAllInbound = allInboundChatRows.filter(
          (m) => resolveSessionOwnerId(m.chatSession) === u.id
        );
        const userAllOutbound = allOutboundChatRows.filter(
          (m) => resolveSessionOwnerId(m.chatSession) === u.id
        );

        // Selected date range rows
        const userInboundRows = userAllInbound.filter((m) => {
          const dt = new Date(m.createdAt);
          return dt >= sinceDate && dt <= untilDate;
        });
        const userOutboundRows = userAllOutbound.filter((m) => {
          const dt = new Date(m.createdAt);
          return dt >= sinceDate && dt <= untilDate;
        });

        // Current billing month rows for 1,000 free quota calculation
        const userMonthServiceRows = userAllInbound.filter((m) => {
          const dt = new Date(m.createdAt);
          return dt >= monthStart && dt <= untilDate;
        });

        const outboundSessionIds = new Set<string>(
          userOutboundRows
            .map((m) => String(m.chatSessionId || "").trim())
            .filter(Boolean)
        );
        const inboundSessionIds = new Set<string>();
        const revertedInboundSessionIds = new Set<string>();

        let flowInboundCount = 0;
        let chatInboundCount = 0;

        for (const m of userInboundRows) {
          const sid = String(m.chatSessionId || "").trim();
          if (sid) inboundSessionIds.add(sid);
          if (sid && outboundSessionIds.has(sid)) {
            revertedInboundSessionIds.add(sid);
          }
          const isFlow =
            String(m.messageType || "").toLowerCase() === "flow_response" ||
            String(m.messageCategory || "").toUpperCase() === "FLOW";
          if (isFlow) flowInboundCount++;
          else chatInboundCount++;
        }

        const botOutboundCount = userOutboundRows.filter((m) =>
          ["BOT", "AI", "AUTOMATION"].includes(
            String(m.senderType || "").toUpperCase()
          )
        ).length;

        const allTimeFlowCount = userAllInbound.filter(
          (m) =>
            String(m.messageType || "").toLowerCase() === "flow_response" ||
            String(m.messageCategory || "").toUpperCase() === "FLOW"
        ).length;
        const allTimeChatCount = userAllInbound.length - allTimeFlowCount;
        const allTimeBotCount = userAllOutbound.filter((m) =>
          ["BOT", "AI", "AUTOMATION"].includes(
            String(m.senderType || "").toUpperCase()
          )
        ).length;

        const inboundReplies = userInboundRows.length;
        const revertedCount =
          inboundSessionIds.size > 0
            ? revertedInboundSessionIds.size
            : Math.min(inboundReplies, outboundSessionIds.size);
        const unrevertedCount = Math.max(0, inboundReplies - revertedCount);

        const rawFreeUsed = Math.max(0, Number(userMonthServiceRows.length || 0));
        const freeServiceUsed = Math.min(rawFreeUsed, FREE_SERVICE_QUOTA_LIMIT);
        const freeServiceRemaining = Math.max(
          0,
          FREE_SERVICE_QUOTA_LIMIT - freeServiceUsed
        );
        const postFreeMessages = Math.max(
          0,
          rawFreeUsed - FREE_SERVICE_QUOTA_LIMIT
        );
        const isOverFreeQuota =
          rawFreeUsed >= FREE_SERVICE_QUOTA_LIMIT || postFreeMessages > 0;
        const unitServiceRate = resolveServiceUnitRate(u);
        const postFreeEstimatedSpend = Number(
          (postFreeMessages * unitServiceRate).toFixed(4)
        );

        let metaSent = 0;
        let metaDelivered = 0;
        let metaRead = 0;
        const wabaDetails: any[] = [];

        for (const rawWaba of u.wabaAccounts) {
          const waba: any = rawWaba;
          let phoneStatus = waba.status || "UNKNOWN";
          let qualityRating = waba.qualityRating || "UNKNOWN";
          let messagingLimit = waba.messagingLimit || "TIER_NOT_FOUND";
          let verifiedName = waba.displayName || waba.displayPhone || "";
          let metaSyncError: string | null = null;

          if (liveFetch && waba.accessToken && waba.phoneNumberId) {
            try {
              const phoneRes = await fetch(
                `https://graph.facebook.com/${GRAPH_VERSION}/${waba.phoneNumberId}?fields=display_phone_number,verified_name,quality_rating,messaging_limit_tier,status&access_token=${waba.accessToken}`,
                { cache: "no-store" }
              );
              const phoneData = await phoneRes.json();

              if (phoneRes.ok && !phoneData.error) {
                phoneStatus = phoneData.status || phoneStatus;
                qualityRating = phoneData.quality_rating || qualityRating;
                messagingLimit =
                  phoneData.messaging_limit_tier || messagingLimit;
                verifiedName = phoneData.verified_name || verifiedName;

                await prisma.wabaAccount.update({
                  where: { id: waba.id },
                  data: {
                    status: phoneStatus,
                    displayName: verifiedName || waba.displayName || null,
                  },
                });
              } else if (phoneData.error) {
                metaSyncError = phoneData.error.message || "Meta API Error";
              }

              if (waba.wabaId) {
                const analyticsUrl = `https://graph.facebook.com/${GRAPH_VERSION}/${waba.wabaId}?fields=analytics.start(${unixStart}).end(${unixEnd}).granularity(DAY).phone_numbers([${waba.phoneNumberId}])&access_token=${waba.accessToken}`;
                const analyticsRes = await fetch(analyticsUrl, {
                  cache: "no-store",
                });
                const analyticsJson = await analyticsRes.json();

                const dataPoints =
                  analyticsJson?.analytics?.data_points || [];
                for (const pt of dataPoints) {
                  metaSent += Number(pt.sent || 0);
                  metaDelivered += Number(pt.delivered || 0);
                  metaRead += Number(pt.read || 0);
                }
              }
            } catch (err: any) {
              metaSyncError = err?.message || "Network error fetching Meta";
            }
          }

          wabaDetails.push({
            id: waba.id,
            wabaId: waba.wabaId,
            phoneNumberId: waba.phoneNumberId,
            displayPhone: waba.displayPhone,
            verifiedName,
            status: phoneStatus,
            qualityRating,
            messagingLimit,
            metaSyncError,
          });
        }

        const effectiveSent = metaSent > 0 ? metaSent : localSent;
        const effectiveDelivered =
          metaDelivered > 0 ? metaDelivered : localDelivered;
        const effectiveRead = metaRead > 0 ? metaRead : localRead;

        const resolvedBalance = Number(resolveUserBalance(u).toFixed(2));

        return {
          userId: u.id,
          name: u.name || u.username || "User",
          username: u.username || "-",
          email: u.email,
          role: u.role,
          apiKey: u.apiKey,
          actualBalance: resolvedBalance,
          walletBalance: resolvedBalance,
          virtualBalance: Number(Number(u.virtualBalance ?? 0).toFixed(2)),
          wabaCount: wabaDetails.length,
          wabas: wabaDetails,
          metrics: {
            sent: effectiveSent,
            delivered: effectiveDelivered,
            read: effectiveRead,
            failed: localFailed,
            metaSent,
            metaDelivered,
            localSent,
            spend: Number(totalSpend.toFixed(2)),
          },
          chatMetrics: {
            inboundReplies,
            revertedCount,
            unrevertedCount,
            chatInboundCount,
            flowInboundCount,
            botOutboundCount,
            allTimeInboundTotal: userAllInbound.length,
            allTimeChatCount,
            allTimeFlowCount,
            allTimeBotCount,
            freeQuotaLimit: FREE_SERVICE_QUOTA_LIMIT,
            freeServiceUsed,
            freeServiceRemaining,
            postFreeMessages,
            postFreeEstimatedSpend,
            isOverFreeQuota,
          },
          serviceReport: {
            includedChannels: ["CHAT", "FLOW", "BOT"],
            totalServiceInboundInRange: inboundReplies,
            chatInboundCount,
            flowInboundCount,
            botOutboundCount,
            allTimeInboundTotal: userAllInbound.length,
            allTimeChatCount,
            allTimeFlowCount,
            allTimeBotCount,
            revertedCount,
            unrevertedCount,
            monthlyTotalServiceCount: rawFreeUsed,
            freeQuotaLimit: FREE_SERVICE_QUOTA_LIMIT,
            freeServiceUsed,
            freeServiceRemaining,
            postFreeMessages,
            postFreeEstimatedSpend,
            isOverFreeQuota,
          },
        };
      })
    );

    const totals = userReports.reduce(
      (acc, item) => {
        acc.totalUsers += 1;
        acc.totalWabas += item.wabaCount;
        acc.sent += item.metrics.sent;
        acc.delivered += item.metrics.delivered;
        acc.read += item.metrics.read;
        acc.failed += item.metrics.failed;
        acc.spend += item.metrics.spend;
        acc.inboundReplies += item.chatMetrics?.inboundReplies || 0;
        acc.revertedCount += item.chatMetrics?.revertedCount || 0;
        acc.chatInboundCount += item.chatMetrics?.chatInboundCount || 0;
        acc.flowInboundCount += item.chatMetrics?.flowInboundCount || 0;
        acc.botOutboundCount += item.chatMetrics?.botOutboundCount || 0;
        acc.allTimeInboundTotal += item.chatMetrics?.allTimeInboundTotal || 0;
        acc.freeServiceUsed += item.chatMetrics?.freeServiceUsed || 0;
        acc.postFreeMessages += item.chatMetrics?.postFreeMessages || 0;
        acc.postFreeEstimatedSpend = Number(
          (
            acc.postFreeEstimatedSpend +
            Number(item.chatMetrics?.postFreeEstimatedSpend || 0)
          ).toFixed(4)
        );
        return acc;
      },
      {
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
      }
    );

    return NextResponse.json(
      {
        success: true,
        days,
        totals,
        serviceReportSummary: {
          includedChannels: ["CHAT", "FLOW", "BOT"],
          freeQuotaLimitPerUser: FREE_SERVICE_QUOTA_LIMIT,
          totalInboundReplies: totals.inboundReplies,
          totalAllTimeHistory: totals.allTimeInboundTotal,
          totalReverted: totals.revertedCount,
          totalChatInbound: totals.chatInboundCount,
          totalFlowInbound: totals.flowInboundCount,
          totalBotOutbound: totals.botOutboundCount,
          totalFreeServiceUsed: totals.freeServiceUsed,
          totalPostFreeMessages: totals.postFreeMessages,
          totalPostFreeEstimatedSpend: totals.postFreeEstimatedSpend,
        },
        reports: userReports,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: any) {
    console.error("Admin Meta Reports API error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}