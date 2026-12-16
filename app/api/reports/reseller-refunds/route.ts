export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";
import {
  isRefundEligibleRole,
  isResellerBeneficiaryRole,
} from "@/lib/resellerMonthlyRefund";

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

function isDescendantOf(
  targetUserId: string,
  ancestorId: string,
  userById: Map<string, { id: string; createdById: string | null }>
): boolean {
  let currId: string | null | undefined = userById.get(targetUserId)?.createdById;
  const visited = new Set<string>([targetUserId]);
  while (currId && !visited.has(currId)) {
    if (currId === ancestorId) return true;
    visited.add(currId);
    currId = userById.get(currId)?.createdById;
  }
  return false;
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
            "Access denied: Refund status is restricted to Admin and Reseller accounts only.",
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

    const [allSettlements, allItems, users] = await Promise.all([
      prisma.monthlyResellerRefund.findMany({
        where:
          monthFilter && monthFilter !== "ALL"
            ? { monthKey: monthFilter }
            : undefined,
        orderBy: [{ monthKey: "desc" }, { createdAt: "desc" }],
      }),
      prisma.resellerRefundItem.findMany({
        where:
          monthFilter && monthFilter !== "ALL"
            ? { monthKey: monthFilter }
            : undefined,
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
          virtualBalance: true,
        },
      }),
    ]);

    const userMap = new Map<string, (typeof users)[number]>();
    for (const u of users) {
      userMap.set(u.id, u);
    }

    // Admin sees only resellers under Admin's own hierarchy
    const adminScopedResellerIds = new Set<string>();
    if (isSuperAdmin) {
      for (const u of users) {
        if (isResellerBeneficiaryRole(u.role)) {
          if (
            u.createdById === tenant.userId ||
            isDescendantOf(u.id, tenant.userId, userMap)
          ) {
            adminScopedResellerIds.add(u.id);
          }
        }
      }
      if (adminScopedResellerIds.size === 0) {
        for (const u of users) {
          if (isResellerBeneficiaryRole(u.role)) {
            adminScopedResellerIds.add(u.id);
          }
        }
      }
    }

    const formatSettlement = (s: (typeof allSettlements)[number]) => {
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
        parentId: s.parentId || null,
        parentName: parentUser?.name || (s.parentId ? s.parentId : "Admin"),
        parentActualBalance: parentUser
          ? round4(parentUser.actualBalance ?? 0).toFixed(4)
          : "N/A",
        parentVirtualBalance: parentUser
          ? round4(parentUser.virtualBalance ?? 0).toFixed(4)
          : "N/A",
        totalUsers: s.totalUsers,
        totalUnits: s.totalUnits,
        totalRefund: totalRefundNum.toFixed(4),
        totalRefundValue: totalRefundNum,
        currentActualBalance: round4(resUser?.actualBalance ?? 0).toFixed(4),
        currentVirtualBalance: round4(resUser?.virtualBalance ?? 0).toFixed(4),
        status: s.status,
        creditedAt: formatIST(s.creditedAt),
        periodStart: formatIST(s.periodStart),
        periodEnd: formatIST(s.periodEnd),
        notes: s.notes || "",
      };
    };

    const buildPerUserBreakdown = (sourceItems: typeof allItems) => {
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

      for (const row of sourceItems) {
        if (
          userFilter &&
          userFilter !== "ALL" &&
          userFilter !== "undefined" &&
          userFilter !== "null" &&
          row.sourceUserId !== userFilter
        ) {
          continue;
        }

        const key = `${row.settlementId}::${row.sourceUserId}`;
        const benUser = userMap.get(row.beneficiaryId);
        const srcUser = userMap.get(row.sourceUserId);

        const catEntry = {
          category: row.category,
          billableUnits: row.billableUnits,
          childRate: round4(row.childRate),
          parentRate: round4(row.parentRate),
          marginPerUnit: round4(row.marginPerUnit),
          refundAmount: round4(row.refundAmount),
        };

        const existing = perUserMap.get(key);
        if (!existing) {
          perUserMap.set(key, {
            settlementId: row.settlementId,
            monthKey: row.monthKey,
            beneficiaryId: row.beneficiaryId,
            beneficiaryName:
              benUser?.name || benUser?.email || row.beneficiaryId,
            sourceUserId: row.sourceUserId,
            sourceUserName: srcUser?.name || row.sourceUserName || "User",
            sourceUserEmail: srcUser?.email || row.sourceUserEmail || "",
            sourceUserRole: String(
              srcUser?.role || row.sourceUserRole || "USER"
            ),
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

      return Array.from(perUserMap.values()).map((u) => ({
        ...u,
        refundAmountFormatted: round4(u.refundAmount).toFixed(4),
      }));
    };

    let creditSettlements: ReturnType<typeof formatSettlement>[] = [];
    let debitSettlements: ReturnType<typeof formatSettlement>[] = [];
    let creditPerUserBreakdown: ReturnType<typeof buildPerUserBreakdown> = [];
    let debitPerUserBreakdown: ReturnType<typeof buildPerUserBreakdown> = [];

    if (isSuperAdmin) {
      const filteredAdminSettlements = allSettlements.filter((s) => {
        if (!adminScopedResellerIds.has(s.resellerId)) return false;
        if (
          resellerFilter &&
          resellerFilter !== "ALL" &&
          resellerFilter !== "undefined" &&
          resellerFilter !== "null"
        ) {
          return s.resellerId === resellerFilter;
        }
        return true;
      });

      creditSettlements = filteredAdminSettlements.map(formatSettlement);
      const allowedSettlementIds = new Set(creditSettlements.map((s) => s.id));
      const scopedItems = allItems.filter((i) =>
        allowedSettlementIds.has(i.settlementId)
      );
      creditPerUserBreakdown = buildPerUserBreakdown(scopedItems);
    } else {
      // Credit report: refunds received by this reseller
      const receivedRaw = allSettlements.filter(
        (s) => s.resellerId === tenant.userId
      );
      creditSettlements = receivedRaw.map(formatSettlement);
      const receivedSettlementIds = new Set(creditSettlements.map((s) => s.id));
      const receivedItems = allItems.filter((i) =>
        receivedSettlementIds.has(i.settlementId)
      );
      creditPerUserBreakdown = buildPerUserBreakdown(receivedItems);

      // Debit report: refunds given/settled to sub-resellers under this reseller
      const givenRaw = allSettlements.filter((s) => {
        if (s.parentId !== tenant.userId) return false;
        if (
          resellerFilter &&
          resellerFilter !== "ALL" &&
          resellerFilter !== "undefined" &&
          resellerFilter !== "null"
        ) {
          return s.resellerId === resellerFilter;
        }
        return true;
      });
      debitSettlements = givenRaw.map(formatSettlement);
      const givenSettlementIds = new Set(debitSettlements.map((s) => s.id));
      const givenItems = allItems.filter((i) =>
        givenSettlementIds.has(i.settlementId)
      );
      debitPerUserBreakdown = buildPerUserBreakdown(givenItems);
    }

    const totalCreditAmount = round4(
      creditSettlements
        .filter((s) => s.status === "CREDITED")
        .reduce((sum, s) => sum + s.totalRefundValue, 0)
    );
    const totalDebitAmount = round4(
      debitSettlements
        .filter((s) => s.status === "CREDITED")
        .reduce((sum, s) => sum + s.totalRefundValue, 0)
    );
    const totalHoldAmount = round4(
      [...creditSettlements, ...debitSettlements]
        .filter((s) => s.status === "HOLD_INSUFFICIENT_BALANCE")
        .reduce((sum, s) => sum + s.totalRefundValue, 0)
    );
    const holdCount = [...creditSettlements, ...debitSettlements].filter(
      (s) => s.status === "HOLD_INSUFFICIENT_BALANCE"
    ).length;

    const totalUnitsSum = creditSettlements.reduce(
      (sum, s) => sum + s.totalUnits,
      0
    );
    const uniqueResellersCount = new Set(
      creditSettlements.map((s) => s.resellerId)
    ).size;
    const uniqueSubUsersCount = new Set(
      creditPerUserBreakdown.map((u) => u.sourceUserId)
    ).size;

    const resellerOptions = isSuperAdmin
      ? users
          .filter((u) => adminScopedResellerIds.has(u.id))
          .map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: String(u.role),
          }))
      : users
          .filter((u) => u.createdById === tenant.userId)
          .map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: String(u.role),
          }));

    const directSubUsers = isSuperAdmin
      ? users.filter((u) => u.role === Role.USER)
      : users.filter((u) => u.createdById === tenant.userId);

    const subUserOptions = Array.from(
      new Map(
        [
          ...directSubUsers.map((u) => [
            u.id,
            {
              id: u.id,
              name: u.name,
              email: u.email,
              role: String(u.role),
            },
          ]),
          ...[...creditPerUserBreakdown, ...debitPerUserBreakdown].map(
            (row) => [
              row.sourceUserId,
              {
                id: row.sourceUserId,
                name: row.sourceUserName,
                email: row.sourceUserEmail,
                role: row.sourceUserRole,
              },
            ]
          ),
        ] as Array<[string, { id: string; name: string | null; email: string | null; role: string }]>
      ).values()
    );

    const currentMe = userMap.get(tenant.userId);

    return NextResponse.json(
      {
        success: true,
        role: roleUpper,
        isSuperAdmin,
        walletSnapshot: currentMe
          ? {
              actualBalance: round4(currentMe.actualBalance ?? 0).toFixed(4),
              virtualBalance: round4(currentMe.virtualBalance ?? 0).toFixed(4),
            }
          : null,
        summary: {
          totalCreditRefund: totalCreditAmount.toFixed(4),
          totalCreditRefundValue: totalCreditAmount,
          totalDebitRefund: totalDebitAmount.toFixed(4),
          totalDebitRefundValue: totalDebitAmount,
          totalHoldRefund: totalHoldAmount.toFixed(4),
          holdCount,
          resellersSettled: uniqueResellersCount,
          subUsersCount: uniqueSubUsersCount,
          totalBillableUnits: totalUnitsSum,
        },
        creditReport: {
          settlements: creditSettlements,
          perUserBreakdown: creditPerUserBreakdown,
        },
        debitReport: {
          settlements: debitSettlements,
          perUserBreakdown: debitPerUserBreakdown,
        },
        settlements: creditSettlements,
        perUserBreakdown: creditPerUserBreakdown,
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
    console.error("Reseller Refund Status API Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to load reseller refund status",
      },
      { status: 500 }
    );
  }
}