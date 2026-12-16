import { prisma } from "@/lib/prisma";
import { consumeServiceReplyQuota } from "@/lib/liveChatService";

export type MessageCategory =
  | "MARKETING"
  | "UTILITY"
  | "SERVICE"
  | "AUTHENTICATION";

const RESELLER_ROLES = new Set(["RESELLER", "WHITE_LABEL_RESELLER"]);
const SUPER_ADMIN_ROLES = new Set(["SUPER_ADMIN"]);

function isReseller(role?: string | null): boolean {
  return RESELLER_ROLES.has(String(role || "").toUpperCase());
}

function isSuperAdmin(role?: string | null): boolean {
  return SUPER_ADMIN_ROLES.has(String(role || "").toUpperCase());
}

function roundMoney(val: number): number {
  return Number(Number(val || 0).toFixed(4));
}

function formatBillingDescription(params: {
  baseDescription: string;
  source?: string | null;
  flowName?: string | null;
  flowId?: string | null;
}): string {
  const flowLabel = String(params.flowName || params.flowId || "").trim();
  const srcLabel = String(params.source || "").trim().toUpperCase();
  const tags: string[] = [];
  if (srcLabel) tags.push(srcLabel);
  if (flowLabel) tags.push(`Flow: ${flowLabel}`);
  if (tags.length === 0) return params.baseDescription;
  if (params.baseDescription.includes(`[${tags.join(" • ")}]`)) {
    return params.baseDescription;
  }
  return `[${tags.join(" • ")}] ${params.baseDescription}`;
}

export function resolveCategoryRate(
  user: {
    perMsgRate?: number | null;
    utilityRate?: number | null;
    serviceRate?: number | null;
    authRate?: number | null;
  },
  category?: string | null
): number {
  const cat = String(category || "MARKETING").toUpperCase();
  if (cat === "UTILITY") return Number(user.utilityRate ?? 0.155);
  if (cat === "SERVICE") return Number(user.serviceRate ?? 0.155);
  if (cat === "AUTHENTICATION" || cat === "AUTH")
    return Number(user.authRate ?? 0.155);
  return Number(user.perMsgRate ?? 0.8046);
}

type ActorUser = {
  id: string;
  role: string;
  username: string | null;
  createdById: string | null;
  actualBalance: number;
  virtualBalance: number;
  walletBalance: number;
  perMsgRate: number;
  utilityRate: number;
  serviceRate: number;
  authRate: number;
};

// Delivered / Billable report aane par balance deduct karne ke liye
export async function deductMessageBalance(params: {
  userId: string;
  category?: string | null;
  units?: number;
  customCost?: number;
  description?: string;
  referenceId?: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  bypassFreeServiceQuota?: boolean;
  source?: string | null;
  flowId?: string | null;
  flowName?: string | null;
}) {
  const units = Math.max(1, Math.floor(Number(params.units ?? 1) || 1));
  const categoryLabel = String(params.category || "MARKETING").toUpperCase();

  return prisma.$transaction(async (tx) => {
    const actor = (await tx.user.findUnique({
      where: { id: params.userId },
      select: {
        id: true,
        role: true,
        username: true,
        createdById: true,
        actualBalance: true,
        virtualBalance: true,
        walletBalance: true,
        perMsgRate: true,
        utilityRate: true,
        serviceRate: true,
        authRate: true,
      },
    })) as ActorUser | null;

    if (!actor) {
      throw new Error("User not found for balance deduction");
    }

    if (isSuperAdmin(actor.role)) {
      return {
        success: true,
        cost: 0,
        resellerCost: 0,
        freeService: false,
        deductedFrom: "NONE" as const,
        user: actor,
        transaction: null,
      };
    }

    const actorRate = resolveCategoryRate(actor, categoryLabel);
    let billableUnits = units;

    // 1000 Free Service Quota check for SERVICE messages
    if (categoryLabel === "SERVICE" && !params.bypassFreeServiceQuota) {
      let paidUnits = 0;
      for (let i = 0; i < units; i++) {
        const qRes = await consumeServiceReplyQuota({
          userId: actor.id,
          wabaId: params.wabaId || null,
          phoneNumberId: params.phoneNumberId || null,
          serviceRate: actorRate,
        });
        if (!qRes?.isFreeService) {
          paidUnits += 1;
        }
      }

      if (paidUnits === 0) {
        return {
          success: true,
          cost: 0,
          resellerCost: 0,
          freeService: true,
          deductedFrom: "FREE_SERVICE_QUOTA" as const,
          user: actor,
          transaction: null,
        };
      }

      billableUnits = paidUnits;
    }

    const actorCost =
      typeof params.customCost === "number" && !Number.isNaN(params.customCost)
        ? roundMoney(params.customCost)
        : roundMoney(actorRate * billableUnits);

    const actorIsReseller = isReseller(actor.role);

    // Parent reseller chain collect karein (e.g. C -> B -> A)
    const resellerAncestors: { user: ActorUser; cost: number }[] = [];
    let nextParentId = actor.createdById;
    const visited = new Set<string>([actor.id]);

    while (nextParentId && !visited.has(nextParentId)) {
      visited.add(nextParentId);
      const parent = (await tx.user.findUnique({
        where: { id: nextParentId },
        select: {
          id: true,
          role: true,
          username: true,
          createdById: true,
          actualBalance: true,
          virtualBalance: true,
          walletBalance: true,
          perMsgRate: true,
          utilityRate: true,
          serviceRate: true,
          authRate: true,
        },
      })) as ActorUser | null;

      if (!parent) break;

      if (isReseller(parent.role)) {
        const pRate = resolveCategoryRate(parent, categoryLabel);
        const pCost = roundMoney(pRate * billableUnits);
        resellerAncestors.push({ user: parent, cost: pCost });
      }

      nextParentId = parent.createdById;
    }

    if (actorIsReseller) {
      if (actorCost > 0 && Number(actor.actualBalance ?? 0) < actorCost) {
        throw new Error("Insufficient ACTUAL balance for reseller");
      }
    } else {
      if (actorCost > 0 && Number(actor.virtualBalance ?? 0) < actorCost) {
        throw new Error("Insufficient VIRTUAL balance for user");
      }
    }

    for (const anc of resellerAncestors) {
      if (anc.cost > 0 && Number(anc.user.actualBalance ?? 0) < anc.cost) {
        throw new Error(
          `Insufficient ACTUAL balance for parent reseller ${anc.user.username || anc.user.id}`
        );
      }
    }

    let updatedActor: any = actor;
    let actorTransaction: any = null;

    if (actorIsReseller) {
      const nextActual = roundMoney(Number(actor.actualBalance ?? 0) - actorCost);
      const nextWallet = roundMoney(
        Math.max(0, Number(actor.walletBalance ?? 0) - actorCost)
      );

      updatedActor = await tx.user.update({
        where: { id: actor.id },
        data: {
          actualBalance: nextActual,
          walletBalance: nextWallet,
        },
      });

      if (actorCost > 0) {
        const desc = formatBillingDescription({
          baseDescription:
            params.description ||
            `WhatsApp ${categoryLabel} (${billableUnits} unit • Reseller Actual)`,
          source: params.source,
          flowId: params.flowId,
          flowName: params.flowName,
        });

        actorTransaction = await tx.walletTransaction.create({
          data: {
            userId: actor.id,
            amount: -actorCost,
            type: "Actual Debit",
            balanceType: "ACTUAL",
            referenceId: params.referenceId || null,
            description: desc,
          },
        });
      }
    } else {
      const nextVirtual = roundMoney(
        Number(actor.virtualBalance ?? 0) - actorCost
      );

      updatedActor = await tx.user.update({
        where: { id: actor.id },
        data: {
          virtualBalance: nextVirtual,
        },
      });

      if (actorCost > 0) {
        const desc = formatBillingDescription({
          baseDescription:
            params.description ||
            `WhatsApp ${categoryLabel} (${billableUnits} unit • User Virtual)`,
          source: params.source,
          flowId: params.flowId,
          flowName: params.flowName,
        });

        actorTransaction = await tx.walletTransaction.create({
          data: {
            userId: actor.id,
            amount: -actorCost,
            type: "Virtual Debit",
            balanceType: "VIRTUAL",
            referenceId: params.referenceId || null,
            description: desc,
          },
        });
      }
    }

    let totalResellerCost = 0;
    for (const anc of resellerAncestors) {
      if (anc.cost > 0) {
        totalResellerCost = roundMoney(totalResellerCost + anc.cost);
        const nextParentActual = roundMoney(
          Number(anc.user.actualBalance ?? 0) - anc.cost
        );
        const nextParentWallet = roundMoney(
          Math.max(0, Number(anc.user.walletBalance ?? 0) - anc.cost)
        );

        await tx.user.update({
          where: { id: anc.user.id },
          data: {
            actualBalance: nextParentActual,
            walletBalance: nextParentWallet,
          },
        });

        const parentDesc = formatBillingDescription({
          baseDescription:
            params.description ||
            `WhatsApp ${categoryLabel} via ${actor.username || actor.id} (${billableUnits} unit • Reseller Actual)`,
          source: params.source,
          flowId: params.flowId,
          flowName: params.flowName,
        });

        await tx.walletTransaction.create({
          data: {
            userId: anc.user.id,
            amount: -anc.cost,
            type: "Actual Debit",
            balanceType: "ACTUAL",
            referenceId: params.referenceId || null,
            description: parentDesc,
          },
        });
      }
    }

    return {
      success: true,
      cost: actorCost,
      resellerCost: totalResellerCost,
      freeService: false,
      deductedFrom: actorIsReseller ? ("ACTUAL" as const) : ("VIRTUAL" as const),
      user: updatedActor,
      transaction: actorTransaction,
    };
  });
}

// Failed / Undelivered case mein wallet mein wapas refund karne ke liye
export async function refundMessageBalance(params: {
  userId: string;
  amount: number;
  resellerAmount?: number;
  category?: string | null;
  units?: number;
  balanceType?: "VIRTUAL" | "ACTUAL" | "BOTH" | string | null;
  description?: string;
  referenceId?: string;
  source?: string | null;
  flowId?: string | null;
  flowName?: string | null;
}) {
  const refundAmount = roundMoney(params.amount || 0);
  const explicitResellerRefund = roundMoney(params.resellerAmount || 0);
  const units = Math.max(1, Math.floor(Number(params.units ?? 1) || 1));
  const categoryLabel = String(params.category || "MARKETING").toUpperCase();

  if (refundAmount <= 0 && explicitResellerRefund <= 0) {
    return { success: true, refunded: 0, user: null, transaction: null };
  }

  return prisma.$transaction(async (tx) => {
    const actor = (await tx.user.findUnique({
      where: { id: params.userId },
      select: {
        id: true,
        role: true,
        username: true,
        createdById: true,
        actualBalance: true,
        virtualBalance: true,
        walletBalance: true,
        perMsgRate: true,
        utilityRate: true,
        serviceRate: true,
        authRate: true,
      },
    })) as ActorUser | null;

    if (!actor) {
      throw new Error("User not found for balance refund");
    }

    if (isSuperAdmin(actor.role)) {
      return { success: true, refunded: 0, user: actor, transaction: null };
    }

    let updatedActor: any = actor;
    let transaction: any = null;

    if (refundAmount > 0) {
      if (isReseller(actor.role)) {
        const nextActual = roundMoney(
          Number(actor.actualBalance ?? 0) + refundAmount
        );
        const nextWallet = roundMoney(
          Number(actor.walletBalance ?? 0) + refundAmount
        );

        updatedActor = await tx.user.update({
          where: { id: actor.id },
          data: {
            actualBalance: nextActual,
            walletBalance: nextWallet,
          },
        });

        transaction = await tx.walletTransaction.create({
          data: {
            userId: actor.id,
            amount: refundAmount,
            type: "Actual Refund",
            balanceType: "ACTUAL",
            referenceId: params.referenceId || null,
            description: formatBillingDescription({
              baseDescription:
                params.description ||
                "Refund for failed/undelivered WhatsApp message (Reseller Actual)",
              source: params.source,
              flowId: params.flowId,
              flowName: params.flowName,
            }),
          },
        });
      } else {
        const nextVirtual = roundMoney(
          Number(actor.virtualBalance ?? 0) + refundAmount
        );

        updatedActor = await tx.user.update({
          where: { id: actor.id },
          data: {
            virtualBalance: nextVirtual,
          },
        });

        transaction = await tx.walletTransaction.create({
          data: {
            userId: actor.id,
            amount: refundAmount,
            type: "Virtual Refund",
            balanceType: "VIRTUAL",
            referenceId: params.referenceId || null,
            description: formatBillingDescription({
              baseDescription:
                params.description ||
                "Refund for failed/undelivered WhatsApp message (User Virtual)",
              source: params.source,
              flowId: params.flowId,
              flowName: params.flowName,
            }),
          },
        });
      }
    }

    let nextParentId = actor.createdById;
    const visited = new Set<string>([actor.id]);

    while (nextParentId && !visited.has(nextParentId)) {
      visited.add(nextParentId);
      const parent = (await tx.user.findUnique({
        where: { id: nextParentId },
        select: {
          id: true,
          role: true,
          username: true,
          createdById: true,
          actualBalance: true,
          virtualBalance: true,
          walletBalance: true,
          perMsgRate: true,
          utilityRate: true,
          serviceRate: true,
          authRate: true,
        },
      })) as ActorUser | null;

      if (!parent) break;

      if (isReseller(parent.role)) {
        const computedParentRefund =
          explicitResellerRefund > 0
            ? explicitResellerRefund
            : refundAmount > 0
            ? roundMoney(resolveCategoryRate(parent, categoryLabel) * units)
            : 0;

        if (computedParentRefund > 0) {
          await tx.user.update({
            where: { id: parent.id },
            data: {
              actualBalance: roundMoney(
                Number(parent.actualBalance ?? 0) + computedParentRefund
              ),
              walletBalance: roundMoney(
                Number(parent.walletBalance ?? 0) + computedParentRefund
              ),
            },
          });

          await tx.walletTransaction.create({
            data: {
              userId: parent.id,
              amount: computedParentRefund,
              type: "Actual Refund",
              balanceType: "ACTUAL",
              referenceId: params.referenceId || null,
              description: formatBillingDescription({
                baseDescription:
                  params.description ||
                  `Refund for failed/undelivered sub-user WhatsApp message via ${actor.username || actor.id} (Reseller Actual)`,
                source: params.source,
                flowId: params.flowId,
                flowName: params.flowName,
              }),
            },
          });
        }
      }

      nextParentId = parent.createdById;
    }

    return {
      success: true,
      refunded: refundAmount,
      user: updatedActor,
      transaction,
    };
  });
}