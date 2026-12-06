import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";
import { isRefundEligibleRole } from "@/lib/resellerMonthlyRefund";

function round4(val: unknown): number {
  const num = Number(val ?? 0);
  return Number.isFinite(num) ? Number(num.toFixed(4)) : 0;
}

function formatIST(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "N/A";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "N/A";
  return d.toLocaleString("en-IN", {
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

    const roleUpper = String(tenant.role || "").toUpperCase();
    if (!isRefundEligibleRole(roleUpper)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Access denied: Refund reports are restricted to Admin and Reseller accounts only.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const monthFilter = (searchParams.get("monthKey") || "").trim();
    const resellerFilter = (searchParams.get("resellerId") || "").trim();
    const userFilter = (searchParams.get("userId") || "").trim();

    const isSuperAdmin =
      Boolean(tenant.isSuperAdmin) || roleUpper === Role.SUPER_ADMIN;

    const settlementWhere: any = {};
    if (monthFilter && monthFilter !== "ALL") {
      settlementWhere.monthKey = monthFilter;
    }

    if (isSuperAdmin) {
      if (
        resellerFilter &&
        resellerFilter !== "ALL" &&
        resellerFilter !== "undefined" &&
        resellerFilter !== "null"
      ) {
        settlementWhere.resellerId = resellerFilter;
      }
    } else {
      // Reseller / White Label Reseller can only see their own settlements
      settlementWhere.resellerId = tenant.userId;
    }

    const itemWhere: any = {};
    if (monthFilter && monthFilter !== "ALL") {
      itemWhere.monthKey = monthFilter;
    }
    if (!isSuperAdmin) {
      itemWhere.beneficiaryId = tenant.userId;
    } else if (
      resellerFilter &&
      resellerFilter !== "ALL" &&
      resellerFilter !== "undefined" &&
      resellerFilter !== "null"
    ) {
      itemWhere.beneficiaryId = resellerFilter;
    }

    if (
      userFilter &&
      userFilter !== "ALL" &&
      userFilter !== "undefined" &&
      userFilter !== "null"
    ) {
      itemWhere.sourceUserId = userFilter;
    }

    const [settlements, items, users] = await Promise.all([
      prisma.monthlyResellerRefund.findMany({
        where: settlementWhere,
        orderBy: [{ monthKey: "desc" }, { createdAt: "desc" }],
      }),
      prisma.resellerRefundItem.findMany({
        where: itemWhere,
        orderBy: [{ monthKey: "desc" }, { refundAmount: "desc" }],
      }),
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdById: true,
          actualBalance: true,
        },
      }),
    ]);

    const userMap = new Map<string, (typeof users)[number]>();
    for (const u of users) {
      userMap.set(u.id, u);
    }

    // Group per-user breakdown by (settlementId, sourceUserId) so total per user across categories is clear
    const perUserMap = new Map<
      string,
      {
        settlementId: string;
        monthKey: string;
        beneficiaryId: string;
        beneficiaryName: string;
        sourceUserId: string;
        sourceUserName: string;
        sourceUserEmail: string;
        sourceUserRole: string;
        billableUnits: number;
        refundAmount: number;
        categories: Array<{
          category: string;
          billableUnits: number;
          childRate: number;
          parentRate: number;
          marginPerUnit: number;
          refundAmount: number;
        }>;
      }
    >();

    for (const row of items) {
      const key = `${row.settlementId}::${row.sourceUserId}`;
      const benUser = userMap.get(row.beneficiaryId);
      const srcUser = userMap.get(row.sourceUserId);

      const existing = perUserMap.get(key);
      const catEntry = {
        category: row.category,
        billableUnits: row.billableUnits,
        childRate: round4(row.childRate),
        parentRate: round4(row.parentRate),
        marginPerUnit: round4(row.marginPerUnit),
        refundAmount: round4(row.refundAmount),
      };

      if (!existing) {
        perUserMap.set(key, {
          settlementId: row.settlementId,
          monthKey: row.monthKey,
          beneficiaryId: row.beneficiaryId,
          beneficiaryName: benUser?.name || benUser?.email || row.beneficiaryId,
          sourceUserId: row.sourceUserId,
          sourceUserName: srcUser?.name || row.sourceUserName || "User",
          sourceUserEmail: srcUser?.email || row.sourceUserEmail || "",
          sourceUserRole: String(srcUser?.role || row.sourceUserRole || "USER"),
          billableUnits: row.billableUnits,
          refundAmount: round4(row.refundAmount),
          categories: [catEntry],
        });
      } else {
        existing.billableUnits += row.billableUnits;
        existing.refundAmount = round4(
          existing.refundAmount + round4(row.refundAmount)
        );
        existing.categories.push(catEntry);
      }
    }

    const formattedSettlements = settlements.map((s) => {
      const resUser = userMap.get(s.resellerId);
      const parentUser = s.parentId ? userMap.get(s.parentId) : null;
      const totalRefundNum = round4(s.totalRefund);

      return {
        id: s.id,
        monthKey: s.monthKey,
        resellerId: s.resellerId,
        resellerName: resUser?.name || "Reseller",
        resellerEmail: resUser?.email || "",
        resellerRole: String(s.resellerRole),
        parentName: parentUser?.name || (s.parentId ? s.parentId : "Admin"),
        totalUsers: s.totalUsers,
        totalUnits: s.totalUnits,
        totalRefund: totalRefundNum.toFixed(4),
        totalRefundValue: totalRefundNum,
        currentActualBalance: round4(resUser?.actualBalance ?? 0).toFixed(4),
        status: s.status,
        creditedAt: formatIST(s.creditedAt),
        periodStart: formatIST(s.periodStart),
        periodEnd: formatIST(s.periodEnd),
        notes: s.notes || "",
      };
    });

    const perUserBreakdown = Array.from(perUserMap.values()).map((u) => ({
      ...u,
      refundAmountFormatted: round4(u.refundAmount).toFixed(4),
    }));

    const totalRefundAmount = round4(
      formattedSettlements.reduce((sum, s) => sum + s.totalRefundValue, 0)
    );
    const totalUnitsSum = formattedSettlements.reduce(
      (sum, s) => sum + s.totalUnits,
      0
    );
    const uniqueResellersCount = new Set(
      formattedSettlements.map((s) => s.resellerId)
    ).size;
    const uniqueSubUsersCount = new Set(
      perUserBreakdown.map((u) => u.sourceUserId)
    ).size;

    const resellerOptions = isSuperAdmin
      ? users
          .filter(
            (u) =>
              u.role === Role.RESELLER || u.role === Role.WHITE_LABEL_RESELLER
          )
          .map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: String(u.role),
          }))
      : [
          {
            id: tenant.userId,
            name: userMap.get(tenant.userId)?.name || "My Account",
            email: userMap.get(tenant.userId)?.email || "",
            role: roleUpper,
          },
        ];

    const subUserOptions = Array.from(perUserMap.values())
      .reduce((acc, row) => {
        if (!acc.some((x) => x.id === row.sourceUserId)) {
          acc.push({
            id: row.sourceUserId,
            name: row.sourceUserName,
            email: row.sourceUserEmail,
            role: row.sourceUserRole,
          });
        }
        return acc;
      }, [] as Array<{ id: string; name: string; email: string; role: string }>);

    return NextResponse.json(
      {
        success: true,
        role: roleUpper,
        isSuperAdmin,
        summary: {
          totalRefund: totalRefundAmount.toFixed(4),
          totalRefundValue: totalRefundAmount,
          resellersSettled: uniqueResellersCount,
          subUsersCount: uniqueSubUsersCount,
          totalBillableUnits: totalUnitsSum,
        },
        settlements: formattedSettlements,
        perUserBreakdown,
        filters: {
          resellers: resellerOptions,
          subUsers: subUserOptions,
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
    console.error("Reseller Refund Report API Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to load reseller refund report",
      },
      { status: 500 }
    );
  }
}