import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

function resolveDateRange(searchParams: URLSearchParams) {
  const startDateParam = searchParams.get("startDate")?.trim();
  const endDateParam = searchParams.get("endDate")?.trim();

  if (startDateParam && endDateParam) {
    const start = new Date(`${startDateParam}T00:00:00.000+05:30`);
    const end = new Date(`${endDateParam}T23:59:59.999+05:30`);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      return { startDate: start, endDate: end };
    }
  }

  const rawDays = Number(searchParams.get("days") || 7);
  const days =
    Number.isFinite(rawDays) && rawDays > 0 ? Math.min(rawDays, 365) : 7;
  const endDate = new Date();
  const startDate = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);
  return { startDate, endDate };
}

async function fetchLivePhoneHealth(
  phoneNumberId: string,
  accessToken: string
) {
  const cleanId = String(phoneNumberId || "").replace(/^PHONE_/, "").trim();
  if (!cleanId || !accessToken) return null;

  try {
    const version = process.env.META_API_VERSION || "v21.0";
    const url = `https://graph.facebook.com/${version}/${encodeURIComponent(
      cleanId
    )}?fields=display_phone_number,verified_name,quality_rating,messaging_limit_tier,status`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    const data = await res.json();
    if (!res.ok || data?.error) {
      return {
        error: data?.error?.message || "Failed to sync phone health from Meta",
      };
    }

    return {
      displayPhone: data.display_phone_number || null,
      verifiedName: data.verified_name || null,
      qualityRating: data.quality_rating || null,
      messagingLimit: data.messaging_limit_tier || null,
      status: data.status || null,
      error: null,
    };
  } catch (err: any) {
    return {
      error: err?.message || "Network error while syncing Meta health",
    };
  }
}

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
    const requestedUserId = (searchParams.get("userId") || "ALL").trim();
    const isLive = searchParams.get("live") === "true";
    const { startDate, endDate } = resolveDateRange(searchParams);

    const isSuperAdmin =
      String(tenant.role || "").trim().toUpperCase() === "SUPER_ADMIN";
    const ownerWhere = getOwnerWhere(tenant);

    let allowedIds: string[] | null = null;
    if (!isSuperAdmin) {
      const set = new Set<string>();
      if (tenant.userId) set.add(String(tenant.userId));
      if (Array.isArray(tenant.allowedUserIds)) {
        for (const id of tenant.allowedUserIds) {
          if (id) set.add(String(id));
        }
      }
      allowedIds = Array.from(set);
    }

    if (requestedUserId && requestedUserId !== "ALL") {
      if (allowedIds && !allowedIds.includes(requestedUserId)) {
        return NextResponse.json(
          { success: false, error: "Access denied for requested user" },
          { status: 403 }
        );
      }
    }

    const userWhere: any = {};
    if (requestedUserId && requestedUserId !== "ALL") {
      userWhere.id = requestedUserId;
    } else if (allowedIds) {
      userWhere.id = { in: allowedIds };
    }

    const users = await prisma.user.findMany({
      where: userWhere,
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        role: true,
        apiKey: true,
        walletBalance: true,
        actualBalance: true,
        virtualBalance: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const userIds = users.map((u) => u.id);

    const wabaAccounts = await prisma.wabaAccount.findMany({
      where: {
        ...(isSuperAdmin ? {} : ownerWhere),
        ...(userIds.length > 0 ? { userId: { in: userIds } } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    const wabasByUser = new Map<string, any[]>();
    for (const w of wabaAccounts) {
      const uid = String(w.userId || "");
      if (!wabasByUser.has(uid)) wabasByUser.set(uid, []);

      let displayPhone = w.displayPhone || w.phoneNumberId || "";
      let verifiedName = w.verifiedName || "";
      let qualityRating = w.qualityRating || "UNKNOWN";
      let messagingLimit = w.messagingLimit || "TIER_1K";
      let status = w.status || "CONNECTED";
      let metaSyncError: string | null = w.metaSyncError || null;

      if (isLive && w.phoneNumberId && w.accessToken) {
        const liveHealth = await fetchLivePhoneHealth(
          w.phoneNumberId,
          w.accessToken
        );
        if (liveHealth) {
          if (liveHealth.error) {
            metaSyncError = liveHealth.error;
          } else {
            displayPhone = liveHealth.displayPhone || displayPhone;
            verifiedName = liveHealth.verifiedName || verifiedName;
            qualityRating = liveHealth.qualityRating || qualityRating;
            messagingLimit = liveHealth.messagingLimit || messagingLimit;
            status = liveHealth.status || status;
            metaSyncError = null;
          }
        }
      }

      wabasByUser.get(uid)!.push({
        id: w.id,
        wabaId: w.wabaId || "",
        phoneNumberId: w.phoneNumberId || "",
        displayPhone,
        verifiedName,
        status,
        qualityRating,
        messagingLimit,
        metaSyncError,
      });
    }

    const logs = await prisma.campaignLog.findMany({
      where: {
        ...(userIds.length > 0 ? { userId: { in: userIds } } : {}),
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        userId: true,
        status: true,
        cost: true,
        deliveredAt: true,
        readAt: true,
      },
    });

    const metricsByUser = new Map<
      string,
      {
        sent: number;
        delivered: number;
        read: number;
        failed: number;
        metaSent: number;
        metaDelivered: number;
        localSent: number;
        spend: number;
      }
    >();

    for (const uid of userIds) {
      metricsByUser.set(uid, {
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        metaSent: 0,
        metaDelivered: 0,
        localSent: 0,
        spend: 0,
      });
    }

    for (const log of logs) {
      const uid = String(log.userId || "");
      const m = metricsByUser.get(uid);
      if (!m) continue;

      const st = String(log.status || "").toUpperCase();
      m.sent += 1;
      m.localSent += 1;

      if (st === "FAILED") {
        m.failed += 1;
      } else if (st === "READ" || log.readAt) {
        m.read += 1;
        m.delivered += 1;
        m.metaSent += 1;
        m.metaDelivered += 1;
      } else if (st === "DELIVERED" || log.deliveredAt) {
        m.delivered += 1;
        m.metaSent += 1;
        m.metaDelivered += 1;
      } else if (st === "SENT") {
        m.metaSent += 1;
      }

      m.spend = Number((m.spend + Number(log.cost || 0)).toFixed(4));
    }

    const reports = users.map((u) => {
      const wabas = wabasByUser.get(u.id) || [];
      const metrics = metricsByUser.get(u.id) || {
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        metaSent: 0,
        metaDelivered: 0,
        localSent: 0,
        spend: 0,
      };

      return {
        userId: u.id,
        name: u.name || u.username || "User",
        username: u.username || "",
        email: u.email || "",
        role: u.role || "USER",
        apiKey: u.apiKey || "",
        walletBalance: Number(u.walletBalance ?? 0),
        actualBalance:
          u.actualBalance !== null && u.actualBalance !== undefined
            ? Number(u.actualBalance)
            : null,
        virtualBalance:
          u.virtualBalance !== null && u.virtualBalance !== undefined
            ? Number(u.virtualBalance)
            : null,
        wabaCount: wabas.length,
        wabas,
        metrics,
      };
    });

    const totals = reports.reduce(
      (acc, item) => {
        acc.totalUsers += 1;
        acc.totalWabas += item.wabaCount;
        acc.sent += item.metrics.sent;
        acc.delivered += item.metrics.delivered;
        acc.read += item.metrics.read;
        acc.failed += item.metrics.failed;
        acc.spend = Number((acc.spend + item.metrics.spend).toFixed(4));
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
      }
    );

    return NextResponse.json({
      success: true,
      reports,
      totals,
    });
  } catch (error: any) {
    console.error("Admin Meta Reports API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load Meta reports" },
      { status: 500 }
    );
  }
}