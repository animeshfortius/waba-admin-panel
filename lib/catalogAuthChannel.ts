import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION
  ? process.env.META_GRAPH_API_VERSION
  : "v27.0";

export interface OnboardedWaba {
  id?: string;
  channelNumber: number;
  wabaId: string;
  phoneNumberId?: string;
  displayPhone?: string;
  displayName?: string;
  accessToken?: string;
  businessId?: string;
  isDefault?: boolean;
}

export async function getAuthenticatedUserId(req: NextRequest): Promise<string> {
  const { searchParams } = new URL(req.url);
  const queryUserId = String(searchParams.get("userId") || "").trim();
  if (queryUserId) return queryUserId;

  try {
    const cookieHeader = req.headers.get("cookie") || "";
    const origin = req.nextUrl.origin;
    const meRes = await fetch(`${origin}/api/auth/me`, {
      method: "GET",
      headers: { cookie: cookieHeader },
      cache: "no-store",
    });
    if (meRes.ok) {
      const meData = await meRes.json();
      if (meData?.user?.id) {
        return String(meData.user.id).trim();
      }
    }
  } catch {
    // ignore session lookup error
  }

  return "";
}

export async function getUserOnboardedWabas(
  userId: string
): Promise<OnboardedWaba[]> {
  if (!userId) return [];

  const dbAny = prisma as any;
  const rawList: Array<{
    id?: string;
    wabaId: string;
    phoneNumberId?: string;
    displayPhone?: string;
    displayName?: string;
    accessToken?: string;
    businessId?: string;
    isDefault?: boolean;
  }> = [];

  try {
    if (dbAny?.wabaAccount && typeof dbAny.wabaAccount.findMany === "function") {
      const rows = await dbAny.wabaAccount.findMany({
        where: { userId },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      });
      if (Array.isArray(rows)) {
        for (const r of rows) {
          const wId = String(r?.wabaId || r?.waba_id || "").trim();
          if (wId) {
            rawList.push({
              id: r?.id ? String(r.id) : undefined,
              wabaId: wId,
              phoneNumberId: r?.phoneNumberId || r?.phone_number_id || undefined,
              displayPhone: r?.displayPhone || r?.phoneNumber || undefined,
              displayName: r?.displayName || r?.name || undefined,
              accessToken: r?.accessToken || undefined,
              businessId: r?.businessId || r?.business_id || undefined,
              isDefault: Boolean(r?.isDefault),
            });
          }
        }
      }
    }
  } catch (err) {
    console.warn("wabaAccount lookup failed:", err);
  }

  if (rawList.length === 0) {
    try {
      if (
        dbAny?.whatsappNumber &&
        typeof dbAny.whatsappNumber.findMany === "function"
      ) {
        const rows = await dbAny.whatsappNumber.findMany({
          where: { userId },
        });
        if (Array.isArray(rows)) {
          for (const r of rows) {
            const wId = String(r?.wabaId || r?.waba_id || "").trim();
            if (wId) {
              rawList.push({
                id: r?.id ? String(r.id) : undefined,
                wabaId: wId,
                phoneNumberId:
                  r?.phoneNumberId || r?.phone_number_id || undefined,
                displayPhone: r?.displayPhone || r?.phoneNumber || undefined,
                displayName: r?.displayName || r?.name || undefined,
                accessToken: r?.accessToken || undefined,
                businessId: r?.businessId || r?.business_id || undefined,
                isDefault: Boolean(r?.isDefault),
              });
            }
          }
        }
      }
    } catch (err) {
      console.warn("whatsappNumber lookup failed:", err);
    }
  }

  const deduped = Array.from(
    new Map(rawList.map((item) => [item.wabaId, item])).values()
  );

  return deduped.map((item, index) => ({
    ...item,
    channelNumber: index + 1,
  }));
}

export function resolveTargetWabas(
  onboardedWabas: OnboardedWaba[],
  requestedWabaId: string,
  channelParam: string
): {
  matched: OnboardedWaba[];
  invalidSelection: boolean;
  activeChannelNumber: number;
} {
  if (requestedWabaId) {
    const byWaba = onboardedWabas.filter((w) => w.wabaId === requestedWabaId);
    return {
      matched: byWaba,
      invalidSelection: byWaba.length === 0,
      activeChannelNumber: byWaba[0]?.channelNumber ?? 1,
    };
  }

  const parsedChannel = Number(channelParam);
  if (
    channelParam &&
    Number.isFinite(parsedChannel) &&
    Math.floor(parsedChannel) >= 1
  ) {
    const targetCh = Math.floor(parsedChannel);
    const byChannel = onboardedWabas.filter(
      (w) => w.channelNumber === targetCh
    );
    return {
      matched: byChannel,
      invalidSelection: byChannel.length === 0,
      activeChannelNumber: targetCh,
    };
  }

  return {
    matched: onboardedWabas,
    invalidSelection: false,
    activeChannelNumber: onboardedWabas[0]?.channelNumber ?? 1,
  };
}

export async function findOrCreateDbCatalog(params: {
  userId: string;
  waba: OnboardedWaba;
  targetCatalogId: string;
  catalogName?: string;
  currency?: string;
  hasToken: boolean;
}) {
  const dbAny = prisma as any;
  if (!dbAny?.catalog?.findFirst || !dbAny?.catalog?.create) {
    return null;
  }

  let dbCatalog = await dbAny.catalog.findFirst({
    where: {
      userId: params.userId,
      wabaId: params.waba.wabaId,
      OR: [
        { id: params.targetCatalogId },
        { metaCatalogId: params.targetCatalogId },
      ],
    },
  });

  if (dbCatalog) {
    if (!dbCatalog.isConnected && params.hasToken) {
      dbCatalog = await dbAny.catalog.update({
        where: { id: dbCatalog.id },
        data: { isConnected: true },
      });
    }
    return dbCatalog;
  }

  const resolvedName =
    String(params.catalogName || "").trim() ||
    `Catalog (${params.targetCatalogId})`;

  return await dbAny.catalog.create({
    data: {
      userId: params.userId,
      wabaAccountId: params.waba.id || null,
      wabaId: params.waba.wabaId,
      phoneNumberId: params.waba.phoneNumberId || null,
      businessId: params.waba.businessId || null,
      channelNumber: params.waba.channelNumber,
      metaCatalogId: params.targetCatalogId,
      name: resolvedName,
      currency: String(params.currency || "INR").trim() || "INR",
      isConnected: Boolean(params.hasToken),
    },
  });
}

export async function pushBatchToMetaCatalog(params: {
  metaCatalogId: string;
  accessToken: string;
  requests: Array<Record<string, unknown>>;
}) {
  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
      params.metaCatalogId
    )}/items_batch`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: params.accessToken,
        item_type: "PRODUCT_ITEM",
        allow_upsert: true,
        requests: params.requests,
      }),
    }
  );

  const json = await res.json().catch(() => ({}));
  return {
    ok: res.ok,
    status: res.status,
    json,
    errorMessage: !res.ok
      ? String(
          json?.error?.message ||
            "Meta Graph API rejected catalog items_batch request"
        )
      : "",
  };
}