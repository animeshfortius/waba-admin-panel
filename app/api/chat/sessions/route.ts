import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";
import {
  computeWindowState,
  getCurrentMonthKey,
  getOrCreateMonthlyQuota,
} from "@/lib/liveChatService";

export async function GET(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get("userId");
    const viewMode = String(searchParams.get("view") || "ALL").toUpperCase(); // LIVE | HISTORY | ALL
    const filterTab = String(searchParams.get("filter") || "ALL").toUpperCase(); // ALL | UNREAD | OPEN | CLOSED | QUOTA_1000_PLUS
    const search = String(searchParams.get("search") || "").trim().toLowerCase();

    const ownerWhere = getOwnerWhere(tenant);
    const whereClause: any = { ...ownerWhere };
    let targetQuotaUserId = tenant.userId;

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
        return NextResponse.json({ success: true, sessions: [] });
      }
      whereClause.userId = requestedUserId;
      targetQuotaUserId = requestedUserId;
    }

    const sessions = await prisma.chatSession.findMany({
      where: whereClause,
      orderBy: { lastMessageAt: "desc" },
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        notes: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    const now = new Date();
    const enriched = sessions.map((s) => {
      const win = computeWindowState(
        s.lastCustomerMessageAt || s.lastMessageAt,
        now
      );
      const isClosed = String(s.status || "").toUpperCase() === "CLOSED";
      const isExpired = !isClosed && !win.isWindowOpen;
      const isLiveActive = !isClosed && win.isWindowOpen;

      return {
        ...s,
        isWindowOpen: win.isWindowOpen,
        remainingMs: win.remainingMs,
        windowExpiresAt: win.windowExpiresAt || s.windowExpiresAt,
        isExpired,
        isLiveActive,
      };
    });

    let filtered = enriched;

    if (viewMode === "LIVE") {
      filtered = filtered.filter((s) => s.isLiveActive);
    } else if (viewMode === "HISTORY") {
      filtered = filtered.filter(
        (s) => s.isExpired || String(s.status || "").toUpperCase() === "CLOSED"
      );
    }

    if (filterTab === "UNREAD") {
      filtered = filtered.filter((s) => Number(s.unreadCount || 0) > 0);
    } else if (filterTab === "OPEN") {
      filtered = filtered.filter(
        (s) => s.isLiveActive && String(s.status || "").toUpperCase() !== "CLOSED"
      );
    } else if (filterTab === "CLOSED") {
      filtered = filtered.filter(
        (s) => String(s.status || "").toUpperCase() === "CLOSED"
      );
    } else if (filterTab === "QUOTA_1000_PLUS") {
      filtered = filtered.filter((s) => Boolean(s.isOverMonthlyQuota));
    }

    if (search) {
      filtered = filtered.filter(
        (s) =>
          String(s.customerPhone || "").toLowerCase().includes(search) ||
          String(s.customerName || "").toLowerCase().includes(search) ||
          String(s.lastMessage || "").toLowerCase().includes(search)
      );
    }

    const monthKey = getCurrentMonthKey(now);
    const quota = await getOrCreateMonthlyQuota({
      userId: targetQuotaUserId,
      monthKey,
    });

    const allowedIds =
      requestedUserId &&
      requestedUserId !== "ALL" &&
      requestedUserId !== "undefined" &&
      requestedUserId !== "null"
        ? [requestedUserId]
        : tenant.allowedUserIds?.length
        ? tenant.allowedUserIds
        : [tenant.userId];

    const campaignLogs = await prisma.campaignLog.findMany({
      where: { userId: { in: allowedIds } },
      select: { cost: true },
    });

    const templateCampaignCost = campaignLogs.reduce(
      (sum, row) => sum + Number(row.cost || 0),
      0
    );

    const quotaSummary = {
      monthKey: quota.monthKey,
      freeLimit: quota.freeLimit,
      serviceRepliesUsed: quota.serviceRepliesUsed,
      freeRemaining: Math.max(0, quota.freeLimit - quota.serviceRepliesUsed),
      paidServiceCount: quota.paidServiceCount,
      inboundFreeCount: quota.inboundFreeCount,
      serviceCost: Number(quota.totalServiceCost || 0),
      templateCampaignCost: Number(templateCampaignCost || 0),
      totalEstimatedCost: Number(
        (
          Number(quota.totalServiceCost || 0) + Number(templateCampaignCost || 0)
        ).toFixed(4)
      ),
      counts: {
        liveActive: enriched.filter((s) => s.isLiveActive).length,
        historyTotal: enriched.filter(
          (s) => s.isExpired || String(s.status || "").toUpperCase() === "CLOSED"
        ).length,
        unread: enriched.filter((s) => Number(s.unreadCount || 0) > 0).length,
        closed: enriched.filter(
          (s) => String(s.status || "").toUpperCase() === "CLOSED"
        ).length,
        quota1000Plus: enriched.filter((s) => Boolean(s.isOverMonthlyQuota))
          .length,
      },
    };

    return NextResponse.json({
      success: true,
      sessions: filtered,
      quotaSummary,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const sessionId = String(body?.sessionId || "").trim();
    const { isBotActive, status, assignedTo, markRead } = body;

    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: "Session ID required" },
        { status: 400 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const existing = await prisma.chatSession.findFirst({
      where: {
        id: sessionId,
        ...ownerWhere,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Session not found or access denied" },
        { status: 404 }
      );
    }

    const updated = await prisma.chatSession.update({
      where: { id: existing.id },
      data: {
        ...(typeof isBotActive === "boolean" && { isBotActive }),
        ...(status && { status: String(status).toUpperCase() }),
        ...(assignedTo !== undefined && { assignedTo }),
        ...(markRead && { unreadCount: 0 }),
      },
    });

    return NextResponse.json({ success: true, session: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}