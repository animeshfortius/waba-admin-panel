import { prisma } from "@/lib/prisma";
import { isResellerRole, isSuperAdminRole } from "@/lib/unifiedBalance";

export type MessageCategory =
  | "MARKETING"
  | "UTILITY"
  | "SERVICE"
  | "AUTHENTICATION";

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

// Delivered / Billable report aane par balance deduct karne ke liye
export async function deductMessageBalance(params: {
  userId: string;
  category?: string | null;
  units?: number;
  customCost?: number;
  description?: string;
  referenceId?: string;
}) {
  const units = Math.max(1, Number(params.units ?? 1));
  const categoryLabel = String(params.category || "MARKETING").toUpperCase();

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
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
    });

    if (!user) {
      throw new Error("User not found for balance deduction");
    }

    if (isSuperAdminRole(user.role)) {
      return {
        success: true,
        cost: 0,
        deductedFrom: "NONE" as const,
        user,
        transaction: null,
      };
    }

    const userRate = resolveCategoryRate(user, categoryLabel);
    const totalCost =
      typeof params.customCost === "number" && !Number.isNaN(params.customCost)
        ? Number(params.customCost.toFixed(4))
        : Number((userRate * units).toFixed(4));

    const actualBal = Number(user.actualBalance ?? 0);
    const virtualBal = Number(user.virtualBalance ?? 0);
    const walletBal = Number(user.walletBalance ?? 0);

    // Case 1: Reseller / White-Label Reseller khud campaign bheje -> Sirf Reseller ke ACTUAL se katega
    if (isResellerRole(user.role)) {
      if (totalCost > 0 && actualBal < totalCost) {
        throw new Error("Insufficient ACTUAL balance for reseller");
      }

      const nextActual = Number((actualBal - totalCost).toFixed(4));
      const nextWallet = Number(Math.max(0, walletBal - totalCost).toFixed(4));

      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: {
          actualBalance: nextActual,
          walletBalance: nextWallet,
        },
      });

      const transaction =
        totalCost > 0
          ? await tx.walletTransaction.create({
              data: {
                userId: user.id,
                amount: -totalCost,
                type: "Actual Debit",
                balanceType: "ACTUAL",
                referenceId: params.referenceId || null,
                description:
                  params.description ||
                  `WhatsApp ${categoryLabel} Campaign (${units} unit • Reseller Actual)`,
              },
            })
          : null;

      return {
        success: true,
        cost: totalCost,
        deductedFrom: "ACTUAL" as const,
        user: updatedUser,
        transaction,
      };
    }

    // Case 2: Regular USER -> Apne VIRTUAL se katega + Agar Reseller ke under hai to Reseller ke ACTUAL se bhi katega
    if (totalCost > 0 && virtualBal < totalCost) {
      throw new Error("Insufficient VIRTUAL balance for user");
    }

    let parentReseller: {
      id: string;
      role: any;
      actualBalance: number;
      walletBalance: number;
      perMsgRate: number;
      utilityRate: number;
      serviceRate: number;
      authRate: number;
    } | null = null;

    let resellerCost = 0;

    if (user.createdById) {
      const parent = await tx.user.findUnique({
        where: { id: user.createdById },
        select: {
          id: true,
          role: true,
          actualBalance: true,
          walletBalance: true,
          perMsgRate: true,
          utilityRate: true,
          serviceRate: true,
          authRate: true,
        },
      });

      if (parent && isResellerRole(parent.role)) {
        parentReseller = parent;
        const resellerRate = resolveCategoryRate(parent, categoryLabel);
        resellerCost = Number((resellerRate * units).toFixed(4));

        if (resellerCost > 0 && Number(parent.actualBalance ?? 0) < resellerCost) {
          throw new Error("Insufficient ACTUAL balance for parent reseller");
        }
      }
    }

    const nextVirtual = Number((virtualBal - totalCost).toFixed(4));

    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: {
        virtualBalance: nextVirtual,
      },
    });

    const userTransaction =
      totalCost > 0
        ? await tx.walletTransaction.create({
            data: {
              userId: user.id,
              amount: -totalCost,
              type: "Virtual Debit",
              balanceType: "VIRTUAL",
              referenceId: params.referenceId || null,
              description:
                params.description ||
                `WhatsApp ${categoryLabel} Campaign (${units} unit • User Virtual)`,
            },
          })
        : null;

    if (parentReseller && resellerCost > 0) {
      const nextResellerActual = Number(
        (Number(parentReseller.actualBalance ?? 0) - resellerCost).toFixed(4)
      );
      const nextResellerWallet = Number(
        Math.max(0, Number(parentReseller.walletBalance ?? 0) - resellerCost).toFixed(4)
      );

      await tx.user.update({
        where: { id: parentReseller.id },
        data: {
          actualBalance: nextResellerActual,
          walletBalance: nextResellerWallet,
        },
      });

      await tx.walletTransaction.create({
        data: {
          userId: parentReseller.id,
          amount: -resellerCost,
          type: "Actual Debit",
          balanceType: "ACTUAL",
          referenceId: params.referenceId || null,
          description:
            params.description ||
            `WhatsApp ${categoryLabel} Sub-User (${user.username || user.id}) • Reseller Actual`,
        },
      });
    }

    return {
      success: true,
      cost: totalCost,
      resellerCost,
      deductedFrom: "VIRTUAL" as const,
      user: updatedUser,
      transaction: userTransaction,
    };
  });
}

// Failed / Undelivered case mein wallet mein wapas refund karne ke liye
export async function refundMessageBalance(params: {
  userId: string;
  amount: number;
  resellerAmount?: number;
  balanceType?: "VIRTUAL" | "ACTUAL" | "BOTH" | string | null;
  description?: string;
  referenceId?: string;
}) {
  const refundAmount = Number(Number(params.amount || 0).toFixed(4));
  const resellerRefund = Number(Number(params.resellerAmount || 0).toFixed(4));

  if (refundAmount <= 0 && resellerRefund <= 0) {
    return { success: true, refunded: 0, user: null, transaction: null };
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: params.userId },
      select: {
        id: true,
        role: true,
        createdById: true,
        actualBalance: true,
        virtualBalance: true,
        walletBalance: true,
      },
    });

    if (!user) {
      throw new Error("User not found for balance refund");
    }

    if (isSuperAdminRole(user.role)) {
      return { success: true, refunded: 0, user, transaction: null };
    }

    let updatedUser = user;
    let transaction: any = null;

    if (refundAmount > 0) {
      if (isResellerRole(user.role)) {
        const nextActual = Number(
          (Number(user.actualBalance ?? 0) + refundAmount).toFixed(4)
        );
        const nextWallet = Number(
          (Number(user.walletBalance ?? 0) + refundAmount).toFixed(4)
        );

        updatedUser = await tx.user.update({
          where: { id: user.id },
          data: {
            actualBalance: nextActual,
            walletBalance: nextWallet,
          },
        });

        transaction = await tx.walletTransaction.create({
          data: {
            userId: user.id,
            amount: refundAmount,
            type: "Actual Refund",
            balanceType: "ACTUAL",
            referenceId: params.referenceId || null,
            description:
              params.description ||
              "Refund for failed/undelivered WhatsApp message (Reseller Actual)",
          },
        });
      } else {
        const nextVirtual = Number(
          (Number(user.virtualBalance ?? 0) + refundAmount).toFixed(4)
        );

        updatedUser = await tx.user.update({
          where: { id: user.id },
          data: {
            virtualBalance: nextVirtual,
          },
        });

        transaction = await tx.walletTransaction.create({
          data: {
            userId: user.id,
            amount: refundAmount,
            type: "Virtual Refund",
            balanceType: "VIRTUAL",
            referenceId: params.referenceId || null,
            description:
              params.description ||
              "Refund for failed/undelivered WhatsApp message (User Virtual)",
          },
        });
      }
    }

    if (resellerRefund > 0 && user.createdById) {
      const parent = await tx.user.findUnique({
        where: { id: user.createdById },
        select: {
          id: true,
          role: true,
          actualBalance: true,
          walletBalance: true,
        },
      });

      if (parent && isResellerRole(parent.role)) {
        await tx.user.update({
          where: { id: parent.id },
          data: {
            actualBalance: Number(
              (Number(parent.actualBalance ?? 0) + resellerRefund).toFixed(4)
            ),
            walletBalance: Number(
              (Number(parent.walletBalance ?? 0) + resellerRefund).toFixed(4)
            ),
          },
        });

        await tx.walletTransaction.create({
          data: {
            userId: parent.id,
            amount: resellerRefund,
            type: "Actual Refund",
            balanceType: "ACTUAL",
            referenceId: params.referenceId || null,
            description:
              params.description ||
              "Refund for failed/undelivered sub-user WhatsApp message (Reseller Actual)",
          },
        });
      }
    }

    return {
      success: true,
      refunded: refundAmount,
      user: updatedUser,
      transaction,
    };
  });
}