import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveCategoryRate } from "@/lib/billingDeduction";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function round4(val: unknown): number {
  const num = Number(val ?? 0);
  return Number.isFinite(num) ? Number(num.toFixed(4)) : 0;
}

export function isRefundEligibleRole(role?: string | null): boolean {
  const r = String(role || "").toUpperCase();
  return r === "SUPER_ADMIN" || r === "RESELLER" || r === "WHITE_LABEL_RESELLER";
}

export function isResellerBeneficiaryRole(role?: string | null): boolean {
  const r = String(role || "").toUpperCase();
  return r === "RESELLER" || r === "WHITE_LABEL_RESELLER";
}

function formatMonthKeyFromIstDate(istDate: Date): string {
  const y = istDate.getUTCFullYear();
  const m = String(istDate.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * Computes previous calendar month boundaries in IST (Asia/Kolkata = UTC+05:30),
 * converted to exact UTC Date objects for Prisma queries.
 */
export function getPreviousMonthIstRange(referenceNow: Date = new Date()): {
  monthKey: string;
  periodStart: Date;
  periodEnd: Date;
} {
  const nowIst = new Date(referenceNow.getTime() + IST_OFFSET_MS);
  const year = nowIst.getUTCFullYear();
  const monthIndex = nowIst.getUTCMonth(); // 0-based current IST month

  // 1st of current IST month at 00:00:00.000 IST in UTC
  const currentMonthStartIstAsUtcMs = Date.UTC(year, monthIndex, 1, 0, 0, 0, 0);
  const periodEnd = new Date(currentMonthStartIstAsUtcMs - IST_OFFSET_MS - 1);

  // Previous IST month
  const prevMonthIndex = monthIndex === 0 ? 11 : monthIndex - 1;
  const prevYear = monthIndex === 0 ? year - 1 : year;
  const periodStartIstAsUtcMs = Date.UTC(prevYear, prevMonthIndex, 1, 0, 0, 0, 0);
  const periodStart = new Date(periodStartIstAsUtcMs - IST_OFFSET_MS);

  const prevMonthIstDate = new Date(periodStartIstAsUtcMs);
  const monthKey = formatMonthKeyFromIstDate(prevMonthIstDate);

  return { monthKey, periodStart, periodEnd };
}

function inferLogCategory(
  log: any,
  tplCategoryMap: Map<string, string>
): string {
  const uid = String(log?.userId || "").trim();
  const tplName = String(log?.templateName || "").trim();

  const mapped =
    tplCategoryMap.get(`${uid}::${tplName}`) ||
    tplCategoryMap.get(`::${tplName}`);
  if (mapped) return mapped;

  const t = tplName.toUpperCase();
  const c = String(log?.campaignName || "").toUpperCase();
  if (t.includes("SERVICE") || c.includes("SERVICE")) return "SERVICE";
  if (t.includes("UTILITY") || c.includes("UTILITY") || t.includes("ADDRESS")) {
    return "UTILITY";
  }
  if (t.includes("AUTH") || t.includes("OTP") || c.includes("AUTH")) {
    return "AUTHENTICATION";
  }
  return "MARKETING";
}

export async function runMonthlyResellerRefundSettlement(params?: {
  monthKey?: string;
  referenceDate?: Date;
}): Promise<{
  success: boolean;
  monthKey: string;
  periodStart: Date;
  periodEnd: Date;
  settledResellersCount: number;
  totalRefundCredited: number;
  results: Array<{
    resellerId: string;
    resellerName: string;
    resellerEmail: string;
    role: Role;
    totalUsers: number;
    totalUnits: number;
    totalRefund: number;
    status: string;
  }>;
}> {
  const defaultRange = getPreviousMonthIstRange(params?.referenceDate);
  let monthKey = defaultRange.monthKey;
  let periodStart = defaultRange.periodStart;
  let periodEnd = defaultRange.periodEnd;

  if (params?.monthKey && /^\d{4}-\d{2}$/.test(params.monthKey.trim())) {
    monthKey = params.monthKey.trim();
    const [yStr, mStr] = monthKey.split("-");
    const y = Number(yStr);
    const m = Number(mStr); // 1-12
    const startIstAsUtcMs = Date.UTC(y, m - 1, 1, 0, 0, 0, 0);
    const nextStartIstAsUtcMs = Date.UTC(y, m, 1, 0, 0, 0, 0);
    periodStart = new Date(startIstAsUtcMs - IST_OFFSET_MS);
    periodEnd = new Date(nextStartIstAsUtcMs - IST_OFFSET_MS - 1);
  }

  const [users, templates, logs] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdById: true,
        perMsgRate: true,
        utilityRate: true,
        serviceRate: true,
        authRate: true,
      },
    }),
    prisma.whatsAppTemplate.findMany({
      select: {
        userId: true,
        name: true,
        category: true,
      },
    }),
    prisma.campaignLog.findMany({
      where: {
        createdAt: { gte: periodStart, lte: periodEnd },
        status: { in: ["DELIVERED", "READ", "delivered", "read"] },
      },
      select: {
        id: true,
        userId: true,
        templateName: true,
        campaignName: true,
        status: true,
      },
    }),
  ]);

  const userById = new Map<string, (typeof users)[number]>();
  for (const u of users) {
    userById.set(u.id, u);
  }

  const tplCategoryMap = new Map<string, string>();
  for (const t of templates) {
    if (t.category) {
      const cat = String(t.category).toUpperCase();
      tplCategoryMap.set(`${t.userId}::${String(t.name || "").trim()}`, cat);
      tplCategoryMap.set(`::${String(t.name || "").trim()}`, cat);
    }
  }

  // Group billable delivered/read units by (sourceUserId, category)
  const sourceCategoryUnits = new Map<string, number>();
  for (const log of logs) {
    const sourceUserId = String(log.userId || "").trim();
    if (!sourceUserId || !userById.has(sourceUserId)) continue;
    const category = inferLogCategory(log, tplCategoryMap);
    const key = `${sourceUserId}::${category}`;
    sourceCategoryUnits.set(key, (sourceCategoryUnits.get(key) || 0) + 1);
  }

  // Build per-beneficiary (RESELLER / WHITE_LABEL_RESELLER) and per-source-user breakdown
  // Key: `${beneficiaryId}::${sourceUserId}::${category}`
  interface BreakdownAcc {
    beneficiaryId: string;
    sourceUserId: string;
    sourceUserName: string;
    sourceUserEmail: string;
    sourceUserRole: Role;
    category: string;
    billableUnits: number;
    childRate: number;
    parentRate: number;
    marginPerUnit: number;
    refundAmount: number;
  }

  const breakdownMap = new Map<string, BreakdownAcc>();

  for (const [key, units] of sourceCategoryUnits.entries()) {
    const [sourceUserId, category] = key.split("::");
    const sourceUser = userById.get(sourceUserId);
    if (!sourceUser) continue;

    // Walk up hierarchy: child -> immediate parent -> higher resellers
    // Stops before SUPER_ADMIN (super admin wallet is never deducted/refunded)
    let childNode = sourceUser;
    let currentParentId = sourceUser.createdById;
    const visited = new Set<string>([sourceUser.id]);

    while (currentParentId && !visited.has(currentParentId)) {
      visited.add(currentParentId);
      const parentNode = userById.get(currentParentId);
      if (!parentNode) break;

      if (
        parentNode.role !== Role.SUPER_ADMIN &&
        isResellerBeneficiaryRole(parentNode.role)
      ) {
        const childRate = round4(resolveCategoryRate(childNode, category));
        const parentRate = round4(resolveCategoryRate(parentNode, category));
        const marginPerUnit = round4(Math.max(0, childRate - parentRate));

        if (marginPerUnit > 0 && units > 0) {
          const itemRefund = round4(marginPerUnit * units);
          const bKey = `${parentNode.id}::${sourceUser.id}::${category}`;
          const prev = breakdownMap.get(bKey);
          if (!prev) {
            breakdownMap.set(bKey, {
              beneficiaryId: parentNode.id,
              sourceUserId: sourceUser.id,
              sourceUserName: sourceUser.name,
              sourceUserEmail: sourceUser.email,
              sourceUserRole: sourceUser.role,
              category,
              billableUnits: units,
              childRate,
              parentRate,
              marginPerUnit,
              refundAmount: itemRefund,
            });
          } else {
            prev.billableUnits += units;
            prev.refundAmount = round4(prev.refundAmount + itemRefund);
          }
        }
      }

      childNode = parentNode;
      currentParentId = parentNode.createdById;
    }
  }

  // Group breakdown rows by beneficiary reseller
  const byReseller = new Map<string, BreakdownAcc[]>();
  for (const accRow of breakdownMap.values()) {
    const list = byReseller.get(accRow.beneficiaryId) || [];
    list.push(accRow);
    byReseller.set(accRow.beneficiaryId, list);
  }

  const results: Array<{
    resellerId: string;
    resellerName: string;
    resellerEmail: string;
    role: Role;
    totalUsers: number;
    totalUnits: number;
    totalRefund: number;
    status: string;
  }> = [];

  let totalRefundCredited = 0;

  for (const [resellerId, items] of byReseller.entries()) {
    const reseller = userById.get(resellerId);
    if (!reseller || !isResellerBeneficiaryRole(reseller.role)) continue;

    const uniqueSourceUsers = new Set(items.map((i) => i.sourceUserId));
    const totalUnits = items.reduce((sum, i) => sum + i.billableUnits, 0);
    const totalRefund = round4(
      items.reduce((sum, i) => sum + i.refundAmount, 0)
    );

    const txOutcome = await prisma.$transaction(async (tx) => {
      const existing = await tx.monthlyResellerRefund.findUnique({
        where: {
          monthKey_resellerId: {
            monthKey,
            resellerId,
          },
        },
      });

      if (existing && existing.status === "CREDITED") {
        return {
          status: "ALREADY_CREDITED",
          totalRefund: round4(existing.totalRefund),
        };
      }

      const settlement =
        existing ||
        (await tx.monthlyResellerRefund.create({
          data: {
            monthKey,
            periodStart,
            periodEnd,
            resellerId,
            resellerRole: reseller.role,
            parentId: reseller.createdById || null,
            totalUsers: uniqueSourceUsers.size,
            totalUnits,
            totalRefund,
            status: "PENDING",
            notes: `Monthly margin refund settlement for ${monthKey}`,
          },
        }));

      for (const item of items) {
        await tx.resellerRefundItem.upsert({
          where: {
            monthKey_beneficiaryId_sourceUserId_category: {
              monthKey,
              beneficiaryId: resellerId,
              sourceUserId: item.sourceUserId,
              category: item.category,
            },
          },
          create: {
            settlementId: settlement.id,
            monthKey,
            beneficiaryId: resellerId,
            sourceUserId: item.sourceUserId,
            sourceUserName: item.sourceUserName,
            sourceUserEmail: item.sourceUserEmail,
            sourceUserRole: item.sourceUserRole,
            category: item.category,
            billableUnits: item.billableUnits,
            childRate: item.childRate,
            parentRate: item.parentRate,
            marginPerUnit: item.marginPerUnit,
            refundAmount: item.refundAmount,
          },
          update: {
            settlementId: settlement.id,
            sourceUserName: item.sourceUserName,
            sourceUserEmail: item.sourceUserEmail,
            sourceUserRole: item.sourceUserRole,
            billableUnits: item.billableUnits,
            childRate: item.childRate,
            parentRate: item.parentRate,
            marginPerUnit: item.marginPerUnit,
            refundAmount: item.refundAmount,
          },
        });
      }

      if (totalRefund > 0) {
        await tx.user.update({
          where: { id: resellerId },
          data: {
            actualBalance: { increment: totalRefund },
            walletBalance: { increment: totalRefund },
          },
        });

        await tx.walletTransaction.create({
          data: {
            userId: resellerId,
            amount: totalRefund,
            type: "CREDIT",
            balanceType: "ACTUAL",
            description: `Monthly Reseller Margin Refund (${monthKey}) across ${uniqueSourceUsers.size} user(s)`,
            referenceId: settlement.id,
          },
        });
      }

      const nowTs = new Date();
      await tx.monthlyResellerRefund.update({
        where: { id: settlement.id },
        data: {
          totalUsers: uniqueSourceUsers.size,
          totalUnits,
          totalRefund,
          status: "CREDITED",
          creditedAt: nowTs,
        },
      });

      return {
        status: "CREDITED",
        totalRefund,
      };
    });

    if (txOutcome.status === "CREDITED") {
      totalRefundCredited = round4(totalRefundCredited + txOutcome.totalRefund);
    }

    results.push({
      resellerId,
      resellerName: reseller.name,
      resellerEmail: reseller.email,
      role: reseller.role,
      totalUsers: uniqueSourceUsers.size,
      totalUnits,
      totalRefund: txOutcome.totalRefund,
      status: txOutcome.status,
    });
  }

  return {
    success: true,
    monthKey,
    periodStart,
    periodEnd,
    settledResellersCount: results.filter((r) => r.status === "CREDITED").length,
    totalRefundCredited,
    results,
  };
}