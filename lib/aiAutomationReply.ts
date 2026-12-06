import { prisma } from "@/lib/prisma";
import { consumeServiceReplyQuota } from "@/lib/liveChatService";
import { deductMessageBalance } from "@/lib/billingDeduction";

export interface AutomationReplyParams {
  userId: string;
  sessionId: string;
  customerPhone: string;
  incomingText: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
}

export interface AutomationReplyResult {
  handled: boolean;
  replyText: string | null;
  cost: number;
  isOverMonthlyQuota: boolean;
  reason: string;
}

/**
 * Temporary placeholder for AI / Automation replies.
 * Keeps admin untouched and safely hooks into SERVICE quota & billing when active.
 */
export async function processAutomationReply(
  params: AutomationReplyParams
): Promise<AutomationReplyResult> {
  const text = String(params.incomingText || "").trim();

  // Temporary default: automation disabled until full flow is wired
  if (!text) {
    return {
      handled: false,
      replyText: null,
      cost: 0,
      isOverMonthlyQuota: false,
      reason: "EMPTY_INCOMING_TEXT",
    };
  }

  return {
    handled: false,
    replyText: null,
    cost: 0,
    isOverMonthlyQuota: false,
    reason: "AUTOMATION_TEMP_PLACEHOLDER",
  };
}

/**
 * Helper ready for when automation sends a SERVICE reply:
 * consumes monthly SERVICE quota and deducts wallet balance only if over free quota.
 */
export async function billAutomatedServiceReply(params: {
  userId: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  referenceId?: string | null;
  description?: string;
}): Promise<{ cost: number; isOverMonthlyQuota: boolean }> {
  const ownerUser = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { serviceRate: true },
  });

  const quotaResult = await consumeServiceReplyQuota({
    userId: params.userId,
    wabaId: params.wabaId || null,
    phoneNumberId: params.phoneNumberId || null,
    serviceRate: ownerUser?.serviceRate ?? 0.155,
  });

  let finalCost = 0;

  if (!quotaResult.isFreeService && Number(quotaResult.cost || 0) > 0) {
    const ded = await deductMessageBalance({
      userId: params.userId,
      category: "SERVICE",
      units: 1,
      customCost: Number(quotaResult.cost),
      wabaId: params.wabaId || null,
      phoneNumberId: params.phoneNumberId || null,
      bypassFreeServiceQuota: true,
      description:
        params.description || "Paid Automation SERVICE reply",
      referenceId: params.referenceId || null,
    });
    finalCost = Number(ded?.cost ?? quotaResult.cost ?? 0);
  }

  return {
    cost: finalCost,
    isOverMonthlyQuota: quotaResult.isOverMonthlyQuota,
  };
}