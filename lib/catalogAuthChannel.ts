import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export const GRAPH_API_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() || "v27.0";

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

export async function getAuthenticatedUserId(
  req: NextRequest
): Promise<string> {
  const cookieHeader = req.headers.get("cookie") || "";
  const authHeader = req.headers.get("authorization") || "";

  if (!cookieHeader && !authHeader) {
    return "";
  }

  try {
    const origin = req.nextUrl.origin;
    const headers: Record<string, string> = {};
    if (cookieHeader) headers.cookie = cookieHeader;
    if (authHeader) headers.authorization = authHeader;

    const meRes = await fetch(`${origin}/api/auth/me`, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!meRes.ok) return "";
    const meData = await meRes.json().catch(() => null);
    const sessionUserId = String(meData?.user?.id || "").trim();
    if (!sessionUserId) return "";

    const { searchParams } = new URL(req.url);
    const requestedUserId = String(searchParams.get("userId") || "").trim();
    if (requestedUserId && requestedUserId !== sessionUserId) {
      return "";
    }

    return sessionUserId;
  } catch {
    return "";
  }
}

export async function getUserOnboardedWabas(
  userId: string
): Promise<OnboardedWaba[]> {
  if (!userId) return [];

  const dbAny = prisma as any;
  const dedupedByWaba = new Map<
    string,
    Omit<OnboardedWaba, "channelNumber">
  >();

  const ingestRows = (rows: unknown) => {
    if (!Array.isArray(rows)) return;
    for (const r of rows as any[]) {
      const wId = String(r?.wabaId || r?.waba_id || "").trim();
      if (!wId) continue;

      const existing = dedupedByWaba.get(wId);
      const candidate = {
        id: r?.id ? String(r.id) : existing?.id,
        wabaId: wId,
        phoneNumberId:
          r?.phoneNumberId || r?.phone_number_id || existing?.phoneNumberId,
        displayPhone:
          r?.displayPhone || r?.phoneNumber || existing?.displayPhone,
        displayName: r?.displayName || r?.name || existing?.displayName,
        accessToken: r?.accessToken || existing?.accessToken,
        businessId:
          r?.businessId || r?.business_id || existing?.businessId,
        isDefault: Boolean(r?.isDefault ?? existing?.isDefault),
      };
      dedupedByWaba.set(wId, candidate);
    }
  };

  try {
    if (typeof dbAny?.wabaAccount?.findMany === "function") {
      const rows = await dbAny.wabaAccount.findMany({
        where: { userId },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      });
      ingestRows(rows);
    }
  } catch (err) {
    console.warn("wabaAccount lookup failed:", err);
  }

  if (dedupedByWaba.size === 0) {
    try {
      if (typeof dbAny?.whatsappNumber?.findMany === "function") {
        const rows = await dbAny.whatsappNumber.findMany({
          where: { userId },
        });
        ingestRows(rows);
      }
    } catch (err) {
      console.warn("whatsappNumber lookup failed:", err);
    }
  }

  return Array.from(dedupedByWaba.values()).map((item, index) => ({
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
  const cleanWabaId = String(requestedWabaId || "").trim();
  if (cleanWabaId) {
    const byWaba = onboardedWabas.filter((w) => w.wabaId === cleanWabaId);
    return {
      matched: byWaba,
      invalidSelection: byWaba.length === 0,
      activeChannelNumber: byWaba[0]?.channelNumber ?? 1,
    };
  }

  const cleanChannel = String(channelParam || "").trim();
  const parsedChannel = Number(cleanChannel);
  if (
    cleanChannel &&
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

  const targetId = String(params.targetCatalogId || "").trim();
  if (!targetId) return null;

  let dbCatalog = await dbAny.catalog.findFirst({
    where: {
      userId: params.userId,
      wabaId: params.waba.wabaId,
      OR: [{ id: targetId }, { metaCatalogId: targetId }],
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
    String(params.catalogName || "").trim() || `Catalog (${targetId})`;

  return await dbAny.catalog.create({
    data: {
      userId: params.userId,
      wabaAccountId: params.waba.id || null,
      wabaId: params.waba.wabaId,
      phoneNumberId: params.waba.phoneNumberId || null,
      businessId: params.waba.businessId || null,
      channelNumber: params.waba.channelNumber,
      metaCatalogId: targetId,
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
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.accessToken}`,
      },
      body: JSON.stringify({
        item_type: "PRODUCT_ITEM",
        allow_upsert: true,
        requests: params.requests,
      }),
      signal: AbortSignal.timeout(20000),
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