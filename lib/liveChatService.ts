import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";

export const SERVICE_FREE_QUOTA_PER_MONTH = 1000;
export const WINDOW_DURATION_MS = 24 * 60 * 60 * 1000;

export function getCurrentMonthKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function computeWindowState(
  lastCustomerMessageAt?: Date | string | null,
  now = new Date()
) {
  if (!lastCustomerMessageAt) {
    return {
      isWindowOpen: false,
      remainingMs: 0,
      windowExpiresAt: null as Date | null,
    };
  }
  const lastMsgTime = new Date(lastCustomerMessageAt).getTime();
  if (Number.isNaN(lastMsgTime)) {
    return {
      isWindowOpen: false,
      remainingMs: 0,
      windowExpiresAt: null as Date | null,
    };
  }
  const expiresAt = new Date(lastMsgTime + WINDOW_DURATION_MS);
  const remainingMs = Math.max(0, expiresAt.getTime() - now.getTime());
  return {
    isWindowOpen: remainingMs > 0,
    remainingMs,
    windowExpiresAt: expiresAt,
  };
}

export async function getOrCreateMonthlyQuota(params: {
  userId: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  monthKey?: string;
}) {
  const monthKey = params.monthKey || getCurrentMonthKey();

  const existing = await prisma.monthlyServiceQuota.findUnique({
    where: {
      userId_monthKey: {
        userId: params.userId,
        monthKey,
      },
    },
  });

  if (existing) return existing;

  try {
    return await prisma.monthlyServiceQuota.create({
      data: {
        userId: params.userId,
        wabaId: params.wabaId || null,
        phoneNumberId: params.phoneNumberId || null,
        monthKey,
        freeLimit: SERVICE_FREE_QUOTA_PER_MONTH,
        serviceRepliesUsed: 0,
        paidServiceCount: 0,
        inboundFreeCount: 0,
        totalServiceCost: 0,
      },
    });
  } catch {
    const retryExisting = await prisma.monthlyServiceQuota.findUnique({
      where: {
        userId_monthKey: {
          userId: params.userId,
          monthKey,
        },
      },
    });
    if (retryExisting) return retryExisting;
    throw new Error("Failed to initialize monthly service quota");
  }
}

export async function recordInboundServiceMessage(params: {
  userId: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
}) {
  const monthKey = getCurrentMonthKey();
  const quota = await getOrCreateMonthlyQuota({ ...params, monthKey });

  const updated = await prisma.monthlyServiceQuota.update({
    where: {
      userId_monthKey: {
        userId: params.userId,
        monthKey,
      },
    },
    data: {
      inboundFreeCount: { increment: 1 },
      wabaId: params.wabaId || quota.wabaId,
      phoneNumberId: params.phoneNumberId || quota.phoneNumberId,
    },
  });

  return {
    quota: updated,
    isOverMonthlyQuota: updated.serviceRepliesUsed >= updated.freeLimit,
  };
}

export async function consumeServiceReplyQuota(params: {
  userId: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  serviceRate?: number;
}) {
  const monthKey = getCurrentMonthKey();
  const quota = await getOrCreateMonthlyQuota({ ...params, monthKey });
  const freeLimit = Math.max(
    0,
    Number(quota.freeLimit ?? SERVICE_FREE_QUOTA_PER_MONTH)
  );
  const unitCost = Number(Number(params.serviceRate ?? 0.155).toFixed(4));

  // Atomic check: agar freeLimit se kam replies use hue hain to free slot consume karo
  const claimedFree = await prisma.monthlyServiceQuota.updateMany({
    where: {
      userId: params.userId,
      monthKey,
      serviceRepliesUsed: { lt: freeLimit },
    },
    data: {
      serviceRepliesUsed: { increment: 1 },
      wabaId: params.wabaId || quota.wabaId,
      phoneNumberId: params.phoneNumberId || quota.phoneNumberId,
    },
  });

  if (claimedFree.count > 0) {
    const updatedFreeQuota = await prisma.monthlyServiceQuota.findUnique({
      where: {
        userId_monthKey: {
          userId: params.userId,
          monthKey,
        },
      },
    });

    return {
      quota: updatedFreeQuota || quota,
      isFreeService: true,
      isOverMonthlyQuota: false,
      cost: 0,
    };
  }

  // Free quota exhaust ho chuka hai -> paid service reply increment karo
  const updatedPaidQuota = await prisma.monthlyServiceQuota.update({
    where: {
      userId_monthKey: {
        userId: params.userId,
        monthKey,
      },
    },
    data: {
      serviceRepliesUsed: { increment: 1 },
      paidServiceCount: { increment: 1 },
      totalServiceCost: { increment: unitCost },
      wabaId: params.wabaId || quota.wabaId,
      phoneNumberId: params.phoneNumberId || quota.phoneNumberId,
    },
  });

  return {
    quota: updatedPaidQuota,
    isFreeService: false,
    isOverMonthlyQuota: true,
    cost: unitCost,
  };
}

export async function downloadMetaMediaToLocal(params: {
  mediaId?: string;
  accessToken?: string;
  fallbackExt?: string;
}): Promise<{
  url: string | null;
  mimeType: string | null;
  fileSize: number | null;
}> {
  const { mediaId, accessToken, fallbackExt = "bin" } = params;
  if (!mediaId || !accessToken) {
    return { url: null, mimeType: null, fileSize: null };
  }

  try {
    const version = process.env.META_API_VERSION || "v21.0";
    const metaRes = await fetch(
      `https://graph.facebook.com/${version}/${encodeURIComponent(mediaId)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!metaRes.ok) {
      return { url: null, mimeType: null, fileSize: null };
    }

    const metaJson = await metaRes.json();
    const downloadUrl = metaJson?.url;
    const mimeType = metaJson?.mime_type || null;
    const fileSize = metaJson?.file_size ? Number(metaJson.file_size) : null;

    if (!downloadUrl) {
      return { url: null, mimeType, fileSize };
    }

    const binRes = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!binRes.ok) {
      return { url: null, mimeType, fileSize };
    }

    const arrayBuffer = await binRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const extFromMime = mimeType
      ?.split("/")?.[1]
      ?.split(";")?.[0]
      ?.replace(/[^a-zA-Z0-9]/g, "");
    const ext = extFromMime || fallbackExt;
    const uploadDir = path.join(process.cwd(), "public", "uploads", "live-chat");
    fs.mkdirSync(uploadDir, { recursive: true });

    const safeFileName = `${Date.now()}_${mediaId}.${ext}`;
    const filePath = path.join(uploadDir, safeFileName);
    fs.writeFileSync(filePath, buffer);

    return {
      url: `/uploads/live-chat/${safeFileName}`,
      mimeType,
      fileSize: fileSize ?? buffer.length,
    };
  } catch {
    return { url: null, mimeType: null, fileSize: null };
  }
}