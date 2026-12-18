import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const GRAPH_API_VERSION = String(
  process.env.META_GRAPH_API_VERSION ||
    process.env.NEXT_PUBLIC_META_GRAPH_VERSION ||
    "v21.0"
).trim();

interface OnboardedWaba {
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

async function getAuthenticatedUserId(req: NextRequest): Promise<string> {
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

async function getUserOnboardedWabas(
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

function resolveTargetWabas(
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

async function detectBusinessIdFromWaba(
  waba: OnboardedWaba,
  token: string
): Promise<string> {
  const existing = String(waba?.businessId || "").trim();
  if (existing) return existing;
  if (!token) return "";

  try {
    const wRes = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
        waba.wabaId
      )}?fields=id,name,owner_business_info&access_token=${encodeURIComponent(
        token
      )}`,
      { cache: "no-store" }
    );
    if (wRes.ok) {
      const wJson = await wRes.json().catch(() => ({}));
      const ownerBizId = String(wJson?.owner_business_info?.id || "").trim();
      if (ownerBizId) return ownerBizId;
    }
  } catch {
    // ignore
  }

  try {
    const bRes = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/me/businesses?fields=id,name,owned_whatsapp_business_accounts{id,name}&access_token=${encodeURIComponent(
        token
      )}`,
      { cache: "no-store" }
    );
    if (bRes.ok) {
      const bJson = await bRes.json().catch(() => ({}));
      const businesses = Array.isArray(bJson?.data) ? bJson.data : [];
      for (const biz of businesses) {
        const ownedWabas = biz?.owned_whatsapp_business_accounts?.data;
        if (
          Array.isArray(ownedWabas) &&
          ownedWabas.some((item: any) => String(item?.id) === waba.wabaId)
        ) {
          return String(biz.id).trim();
        }
      }
      if (businesses.length === 1 && businesses[0]?.id) {
        return String(businesses[0].id).trim();
      }
    }
  } catch {
    // ignore
  }

  try {
    const dbgRes = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/debug_token?input_token=${encodeURIComponent(
        token
      )}&access_token=${encodeURIComponent(token)}`,
      { cache: "no-store" }
    );
    if (dbgRes.ok) {
      const dbgJson = await dbgRes.json().catch(() => ({}));
      const scopes = dbgJson?.data?.granular_scopes;
      if (Array.isArray(scopes)) {
        for (const sc of scopes) {
          if (
            (sc?.scope === "catalog_management" ||
              sc?.scope === "business_management" ||
              sc?.scope === "whatsapp_business_management") &&
            Array.isArray(sc?.target_ids) &&
            sc.target_ids.length > 0
          ) {
            return String(sc.target_ids[0]).trim();
          }
        }
      }
    }
  } catch {
    // ignore
  }

  return "";
}

async function persistDetectedBusinessId(
  waba: OnboardedWaba,
  businessId: string
): Promise<void> {
  if (!businessId || !waba?.id) return;
  try {
    const dbAny = prisma as any;
    if (dbAny?.wabaAccount && typeof dbAny.wabaAccount.update === "function") {
      await dbAny.wabaAccount.update({
        where: { id: waba.id },
        data: { businessId },
      });
    }
  } catch {
    // ignore if column name differs
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedWabaId = String(searchParams.get("wabaId") || "").trim();
    const channelParam = String(searchParams.get("channel") || "").trim();
    const catalogId = String(searchParams.get("catalogId") || "").trim();
    const mode = String(searchParams.get("mode") || "catalogs").trim();
    const userId = await getAuthenticatedUserId(req);

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          catalogs: [],
          products: [],
          feeds: [],
          error: "Logged-in user session not found",
        },
        { status: 401 }
      );
    }

    const onboardedWabas = await getUserOnboardedWabas(userId);
    const allowedWabaIds = new Set(onboardedWabas.map((w) => w.wabaId));

    const channelsMeta = onboardedWabas.map((w) => ({
      channelNumber: w.channelNumber,
      wabaId: w.wabaId,
      phoneNumberId: w.phoneNumberId || null,
      displayPhone: w.displayPhone || null,
      displayName: w.displayName || `Channel #${w.channelNumber}`,
      isDefault: Boolean(w.isDefault),
      businessId: w.businessId || null,
    }));

    if (allowedWabaIds.size === 0) {
      return NextResponse.json({
        success: true,
        catalogs: [],
        products: [],
        feeds: [],
        channels: [],
        activeChannelNumber: 1,
        onboardedWabaIds: [],
        metaBusinessId: null,
      });
    }

    const { matched: targetWabas, invalidSelection, activeChannelNumber } =
      resolveTargetWabas(onboardedWabas, requestedWabaId, channelParam);

    if (invalidSelection) {
      return NextResponse.json(
        {
          success: false,
          catalogs: [],
          products: [],
          feeds: [],
          channels: channelsMeta,
          error:
            "Selected channel or WABA account does not belong to logged-in user",
        },
        { status: 403 }
      );
    }

    const primaryWaba = targetWabas[0];
    const primaryToken = String(
      primaryWaba?.accessToken || process.env.META_SYSTEM_USER_TOKEN || ""
    ).trim();

    let resolvedBizId = "";
    if (primaryWaba) {
      resolvedBizId = await detectBusinessIdFromWaba(primaryWaba, primaryToken);
      if (resolvedBizId && !primaryWaba.businessId) {
        await persistDetectedBusinessId(primaryWaba, resolvedBizId);
      }
    }

    const dbAny = prisma as any;

    const connectedCatalogs: Array<{
      id: string;
      dbId?: string;
      name: string;
      productCount?: number;
      wabaId: string;
      phoneNumberId?: string;
      channelNumber: number;
      displayPhone?: string;
      businessId?: string | null;
      source?: string;
    }> = [];

    try {
      if (dbAny?.catalog?.findMany) {
        const dbCatalogs = await dbAny.catalog.findMany({
          where: {
            userId,
            wabaId: { in: targetWabas.map((w) => w.wabaId) },
            isConnected: true,
          },
          include: {
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: "desc" },
        });
        for (const c of dbCatalogs) {
          const wInfo = targetWabas.find((w) => w.wabaId === c.wabaId);
          const catBizId =
            c.businessId ||
            (wInfo?.wabaId === primaryWaba?.wabaId && resolvedBizId
              ? resolvedBizId
              : wInfo?.businessId || null);
          connectedCatalogs.push({
            id: String(c.metaCatalogId || c.id),
            dbId: String(c.id),
            name: String(c.name),
            productCount:
              typeof c?._count?.items === "number" ? c._count.items : undefined,
            wabaId: String(c.wabaId),
            phoneNumberId: c.phoneNumberId || wInfo?.phoneNumberId,
            channelNumber: Number(c.channelNumber || wInfo?.channelNumber || 1),
            displayPhone: wInfo?.displayPhone,
            businessId: catBizId,
            source: "connected",
          });
        }
      }
    } catch (dbErr) {
      console.warn("DB connected catalog lookup failed:", dbErr);
    }

    const uniqueConnectedCatalogs = Array.from(
      new Map(
        connectedCatalogs.map((c) => [`${c.wabaId}:${c.id}`, c])
      ).values()
    ).filter((c) => allowedWabaIds.has(c.wabaId));

    const isCatalogConnected = (targetId: string) =>
      uniqueConnectedCatalogs.some(
        (c) => c.id === targetId || c.dbId === targetId
      );

    if (mode === "products") {
      if (!catalogId || !isCatalogConnected(catalogId)) {
        return NextResponse.json({
          success: true,
          products: [],
          message:
            "Only connected catalogs can be managed. Connect a catalogue ID first.",
        });
      }

      let dbCatalogRow: any = null;
      try {
        if (dbAny?.catalog?.findFirst) {
          dbCatalogRow = await dbAny.catalog.findFirst({
            where: {
              userId,
              wabaId: { in: targetWabas.map((w) => w.wabaId) },
              isConnected: true,
              OR: [{ id: catalogId }, { metaCatalogId: catalogId }],
            },
            orderBy: { updatedAt: "desc" },
          });
        }
      } catch (dbCatErr) {
        console.warn("DB catalog row lookup failed:", dbCatErr);
      }

      let dbItems: any[] = [];
      try {
        if (dbAny?.catalogItem?.findMany) {
          const catalogFilterIds = Array.from(
            new Set(
              [catalogId, dbCatalogRow?.id, dbCatalogRow?.metaCatalogId].filter(
                Boolean
              )
            )
          );

          dbItems = await dbAny.catalogItem.findMany({
            where: {
              userId,
              catalogId: { in: catalogFilterIds },
            },
            orderBy: { updatedAt: "desc" },
          });
        }
      } catch (dbErr) {
        console.warn("DB catalogItem lookup failed:", dbErr);
      }

      const normalizedDbItems = Array.isArray(dbItems)
        ? dbItems.map((item: any) => {
            const resolvedCategory = String(
              item.category ||
                item.fbProductCategory ||
                item.googleProductCategory ||
                ""
            ).trim();
            return {
              id: String(item.id || ""),
              retailerId: String(
                item.retailerId || item.contentId || item.id || ""
              ),
              title: String(item.title || item.name || "Untitled Product"),
              name: String(item.title || item.name || "Untitled Product"),
              description: String(item.description || ""),
              price:
                item.price !== undefined && item.price !== null
                  ? String(item.price)
                  : "",
              salePrice:
                item.salePrice !== undefined && item.salePrice !== null
                  ? Number(item.salePrice)
                  : null,
              currency: String(item.currency || "INR"),
              condition: String(item.condition || "new"),
              availability: String(item.availability || "in stock"),
              status: String(item.status || item.visibility || "active"),
              visibility: String(item.visibility || item.status || "published"),
              link: String(item.link || item.url || ""),
              url: String(item.link || item.url || ""),
              imageUrl: String(item.imageUrl || item.image_url || ""),
              brand: String(item.brand || ""),
              color: String(item.color || ""),
              gender: String(item.gender || ""),
              material: String(item.material || ""),
              pattern: String(item.pattern || ""),
              size: String(item.size || ""),
              category: resolvedCategory,
              fb_product_category: resolvedCategory,
              updatedAt: item.updatedAt
                ? new Date(item.updatedAt).toISOString()
                : undefined,
              source: "db",
            };
          })
        : [];

      if (normalizedDbItems.length > 0) {
        return NextResponse.json({
          success: true,
          products: normalizedDbItems,
          source: "db",
        });
      }

      let metaError: string | null = null;
      const effectiveMetaCatalogId = String(
        dbCatalogRow?.metaCatalogId || catalogId
      ).trim();
      const matchedCatalogWaba = targetWabas.find(
        (w) => w.wabaId === dbCatalogRow?.wabaId
      );
      const effectiveToken = String(
        matchedCatalogWaba?.accessToken ||
          primaryToken ||
          process.env.META_SYSTEM_USER_TOKEN ||
          ""
      ).trim();

      if (effectiveToken) {
        try {
          const pUrl = `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
            effectiveMetaCatalogId
          )}/products?fields=id,retailer_id,name,description,price,sale_price,currency,condition,availability,visibility,url,image_url,brand,fb_product_category,color,gender,material,pattern,size&limit=100&access_token=${encodeURIComponent(
            effectiveToken
          )}`;

          const pRes = await fetch(pUrl, { cache: "no-store" });
          const pJson = await pRes.json().catch(() => ({}));

          if (pRes.ok && Array.isArray(pJson?.data)) {
            const metaProducts = pJson.data.map((item: any) => {
              const catVal = String(item.fb_product_category || "").trim();
              return {
                id: String(item.id || ""),
                retailerId: String(item.retailer_id || item.id || ""),
                title: String(item.name || "Untitled Product"),
                name: String(item.name || "Untitled Product"),
                description: String(item.description || ""),
                price: String(item.price || ""),
                salePrice: item.sale_price ? String(item.sale_price) : null,
                currency: String(item.currency || "INR"),
                condition: String(item.condition || "new"),
                availability: String(item.availability || "in stock"),
                status:
                  String(item.visibility || "published").toLowerCase() ===
                  "hidden"
                    ? "hidden"
                    : "active",
                visibility: String(item.visibility || "published"),
                link: String(item.url || ""),
                url: String(item.url || ""),
                imageUrl: String(item.image_url || ""),
                brand: String(item.brand || ""),
                color: String(item.color || ""),
                gender: String(item.gender || ""),
                material: String(item.material || ""),
                pattern: String(item.pattern || ""),
                size: String(item.size || ""),
                category: catVal,
                fb_product_category: catVal,
                source: "meta",
              };
            });

            return NextResponse.json({
              success: true,
              products: metaProducts,
              source: "meta",
            });
          } else {
            metaError =
              pJson?.error?.message ||
              `Meta Graph API returned status ${pRes.status}`;
          }
        } catch (err: any) {
          metaError = err?.message || "Failed to reach Meta Graph API";
        }
      } else {
        metaError = "Missing Meta access token for selected channel";
      }

      return NextResponse.json({
        success: true,
        products: [],
        source: "none",
        metaError,
      });
    }

    if (mode === "feeds") {
      if (!catalogId || !isCatalogConnected(catalogId)) {
        return NextResponse.json({ success: true, feeds: [] });
      }

      let dbFeeds: any[] = [];
      try {
        if (dbAny?.catalogDataFeed?.findMany) {
          dbFeeds = await dbAny.catalogDataFeed.findMany({
            where: {
              userId,
              OR: [{ catalogId }, { catalog: { metaCatalogId: catalogId } }],
            },
            orderBy: { createdAt: "desc" },
          });
        }
      } catch (dbErr) {
        console.warn("DB catalogDataFeed lookup failed:", dbErr);
      }

      return NextResponse.json({ success: true, feeds: dbFeeds });
    }

    return NextResponse.json({
      success: true,
      catalogs: uniqueConnectedCatalogs,
      channels: channelsMeta,
      activeChannelNumber,
      onboardedWabaIds: Array.from(allowedWabaIds),
      metaBusinessId: resolvedBizId || null,
    });
  } catch (error) {
    console.error("GET /api/catalogs error:", error);
    return NextResponse.json(
      {
        success: false,
        catalogs: [],
        error: "Failed to load connected catalogues",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "connect_catalog").trim();
    const requestedWabaId = String(body?.wabaId || "").trim();
    const channelParam = String(
      body?.channelNumber ?? body?.channel ?? ""
    ).trim();
    const bodyUserId = String(body?.userId || "").trim();
    const userId = bodyUserId || (await getAuthenticatedUserId(req));

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Logged-in user session not found" },
        { status: 401 }
      );
    }

    const onboardedWabas = await getUserOnboardedWabas(userId);
    const allowedWabaIds = new Set(onboardedWabas.map((w) => w.wabaId));

    const { matched: targetWabas, invalidSelection } = resolveTargetWabas(
      onboardedWabas,
      requestedWabaId,
      channelParam
    );
    const matchedWaba = targetWabas[0];

    if (
      !matchedWaba ||
      invalidSelection ||
      !allowedWabaIds.has(matchedWaba.wabaId)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Please select a valid onboarded WhatsApp channel/number under your logged-in account.",
        },
        { status: 403 }
      );
    }

    const wabaId = matchedWaba.wabaId;
    const channelNumber = matchedWaba.channelNumber;
    const token = String(
      matchedWaba?.accessToken || process.env.META_SYSTEM_USER_TOKEN || ""
    ).trim();
    const dbAny = prisma as any;

    const detectedBizId = await detectBusinessIdFromWaba(matchedWaba, token);
    if (detectedBizId && !matchedWaba.businessId) {
      await persistDetectedBusinessId(matchedWaba, detectedBizId);
    }
    const effectiveBizId = detectedBizId || matchedWaba.businessId || null;

    if (action === "add_items_batch" || action === "update_items_batch") {
      const targetCatalogId = String(body?.catalogId || "").trim();
      const rawItems = Array.isArray(body?.items) ? body.items : [];

      if (!targetCatalogId) {
        return NextResponse.json(
          { success: false, error: "Please select a connected catalog" },
          { status: 400 }
        );
      }

      if (rawItems.length === 0) {
        return NextResponse.json(
          { success: false, error: "Please provide at least one item" },
          { status: 400 }
        );
      }

      let dbCatalog: any = null;
      if (dbAny?.catalog?.findFirst) {
        dbCatalog = await dbAny.catalog.findFirst({
          where: {
            userId,
            wabaId,
            isConnected: true,
            OR: [{ id: targetCatalogId }, { metaCatalogId: targetCatalogId }],
          },
          orderBy: { updatedAt: "desc" },
        });
      }

      if (!dbCatalog) {
        return NextResponse.json(
          {
            success: false,
            error:
              "This catalog is not connected to the selected channel in the panel yet. Please connect it first.",
          },
          { status: 400 }
        );
      }

      const requestsPayload = rawItems.map((item: any, idx: number) => {
        const retailerId = String(
          item.retailerId || item.contentId || `SKU_${Date.now()}_${idx + 1}`
        ).trim();
        const priceNum = Number(item.price || 0);
        const currency = String(item.currency || "INR").trim();
        const rawImgUrl = String(item.imageUrl || "").trim();
        const isPublicHttpUrl = /^https?:\/\//i.test(rawImgUrl);
        const rawCategory = String(
          item.category ||
            item.fbProductCategory ||
            item.googleProductCategory ||
            ""
        ).trim();
        const validMetaCategory =
          rawCategory &&
          rawCategory.toLowerCase() !== "other" &&
          rawCategory.toLowerCase() !== "none"
            ? rawCategory
            : undefined;

        const isOutOfStock =
          String(item.availability || "").toLowerCase() === "out_of_stock" ||
          String(item.availability || "").toLowerCase() === "out of stock";
        const isHidden =
          String(item.status || "").toLowerCase() === "hidden" ||
          String(item.visibility || "").toLowerCase() === "hidden";

        return {
          method: "UPDATE",
          retailer_id: retailerId,
          data: {
            name: String(item.title || `Item ${idx + 1}`).trim(),
            description: String(item.description || "").trim(),
            url: String(item.link || "https://fortius.in.net").trim(),
            image_url: isPublicHttpUrl ? rawImgUrl : undefined,
            price: `${Math.round(priceNum * 100)} ${currency}`,
            availability: isOutOfStock ? "out of stock" : "in stock",
            visibility: isHidden ? "hidden" : "published",
            condition: String(item.condition || "new").toLowerCase(),
            brand: String(item.brand || "").trim() || undefined,
            fb_product_category: validMetaCategory,
            google_product_category: validMetaCategory,
            color: String(item.color || "").trim() || undefined,
            gender: String(item.gender || "").trim() || undefined,
            material: String(item.material || "").trim() || undefined,
            pattern: String(item.pattern || "").trim() || undefined,
            size: String(item.size || "").trim() || undefined,
          },
        };
      });

      let syncedToMeta = false;
      let metaResponse: any = null;
      let metaErrorMessage = "";

      if (token) {
        try {
          const effectiveMetaCatId = String(
            dbCatalog.metaCatalogId || targetCatalogId
          ).trim();
          const batchRes = await fetch(
            `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
              effectiveMetaCatId
            )}/items_batch`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                access_token: token,
                item_type: "PRODUCT_ITEM",
                allow_upsert: true,
                requests: requestsPayload,
              }),
            }
          );

          const batchJson = await batchRes.json().catch(() => ({}));
          if (!batchRes.ok) {
            metaErrorMessage =
              batchJson?.error?.message ||
              "Meta Graph API rejected catalog items_batch";
          } else {
            syncedToMeta = true;
            metaResponse = batchJson;
          }
        } catch (metaErr: any) {
          metaErrorMessage =
            metaErr?.message || "Failed to reach Meta Graph API";
        }
      }

      if (dbCatalog && dbAny?.catalogItem?.upsert) {
        for (let idx = 0; idx < rawItems.length; idx++) {
          const item = rawItems[idx];
          const reqItem = requestsPayload[idx];
          const priceNum = Number(item.price || 0);
          const salePriceNum =
            item.salePrice !== undefined &&
            item.salePrice !== null &&
            String(item.salePrice).trim() !== ""
              ? Number(item.salePrice)
              : null;

          const normalizedCategory =
            String(
              item.category ||
                item.fbProductCategory ||
                item.googleProductCategory ||
                ""
            ).trim() || null;

          const isHidden =
            String(item.status || "").toLowerCase() === "hidden" ||
            String(item.visibility || "").toLowerCase() === "hidden";

          const baseData = {
            title: String(item.title || `Item ${idx + 1}`).trim(),
            description: String(item.description || "").trim() || null,
            link: String(item.link || "").trim() || null,
            imageUrl: String(item.imageUrl || "").trim() || null,
            price: Number.isNaN(priceNum) ? 0 : priceNum,
            salePrice:
              salePriceNum !== null && !Number.isNaN(salePriceNum)
                ? salePriceNum
                : null,
            category: normalizedCategory,
            condition: String(item.condition || "new").toLowerCase(),
            availability:
              item.availability === "out_of_stock" ||
              item.availability === "out of stock"
                ? "out of stock"
                : "in stock",
            status: isHidden ? "hidden" : "active",
            visibility: isHidden ? "hidden" : "published",
            brand: String(item.brand || "").trim() || null,
            contentId:
              String(item.contentId || reqItem.retailer_id).trim() || null,
            color: String(item.color || "").trim() || null,
            gender: String(item.gender || "").trim() || null,
            material: String(item.material || "").trim() || null,
            pattern: String(item.pattern || "").trim() || null,
            size: String(item.size || "").trim() || null,
            variantsJson: item.variants ?? null,
            metaSyncStatus: syncedToMeta
              ? "SYNCED"
              : metaErrorMessage
              ? "FAILED"
              : "PENDING",
            metaError: metaErrorMessage || null,
          };

          await dbAny.catalogItem.upsert({
            where: {
              catalogId_retailerId: {
                catalogId: dbCatalog.id,
                retailerId: reqItem.retailer_id,
              },
            },
            update: baseData,
            create: {
              catalogId: dbCatalog.id,
              userId,
              retailerId: reqItem.retailer_id,
              ...baseData,
            },
          });
        }
      }

      return NextResponse.json({
        success: true,
        syncedToMeta,
        savedToDb: Boolean(dbCatalog),
        count: rawItems.length,
        channelNumber,
        metaBusinessId: effectiveBizId,
        metaResponse,
        metaWarning: metaErrorMessage || undefined,
        message: syncedToMeta
          ? "Items saved to DB and synced to Meta Commerce Manager."
          : "Items saved to panel database.",
      });
    }

    const rawId = body ? (body.catalogId ? body.catalogId : body.id) : "";
    const catalogId = String(rawId ? rawId : "").trim();
    const name = String(body && body.name ? body.name : "").trim();

    if (!catalogId) {
      return NextResponse.json(
        { success: false, error: "Please provide a valid Meta Catalogue ID" },
        { status: 400 }
      );
    }

    let resolvedName = name;
    if (!resolvedName && token) {
      try {
        const cRes = await fetch(
          `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
            catalogId
          )}?fields=id,name&access_token=${encodeURIComponent(token)}`,
          { cache: "no-store" }
        );
        if (cRes.ok) {
          const cJson = await cRes.json().catch(() => ({}));
          if (cJson?.name) {
            resolvedName = String(cJson.name).trim();
          }
        }
      } catch {
        // ignore lookup fallback error
      }
    }
    if (!resolvedName) {
      resolvedName = `Catalog (${catalogId})`;
    }

    let savedCatalog: any = null;

    if (dbAny?.catalog) {
      const existingByMeta = await dbAny.catalog.findFirst({
        where: {
          userId,
          wabaId,
          channelNumber,
          metaCatalogId: catalogId,
        },
        orderBy: { updatedAt: "desc" },
      });

      if (existingByMeta && typeof dbAny.catalog.update === "function") {
        savedCatalog = await dbAny.catalog.update({
          where: { id: existingByMeta.id },
          data: {
            name: name || existingByMeta.name || resolvedName,
            wabaAccountId: matchedWaba.id || null,
            phoneNumberId: matchedWaba.phoneNumberId || null,
            businessId: effectiveBizId,
            isConnected: true,
          },
        });
      } else if (typeof dbAny.catalog.upsert === "function") {
        savedCatalog = await dbAny.catalog.upsert({
          where: {
            userId_wabaId_channelNumber_name: {
              userId,
              wabaId,
              channelNumber,
              name: resolvedName,
            },
          },
          update: {
            wabaAccountId: matchedWaba.id || null,
            phoneNumberId: matchedWaba.phoneNumberId || null,
            businessId: effectiveBizId,
            metaCatalogId: catalogId,
            isConnected: true,
          },
          create: {
            userId,
            wabaAccountId: matchedWaba.id || null,
            wabaId,
            phoneNumberId: matchedWaba.phoneNumberId || null,
            businessId: effectiveBizId,
            channelNumber,
            metaCatalogId: catalogId,
            name: resolvedName,
            currency: String(body?.currency || "INR").trim() || "INR",
            isConnected: true,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      metaBusinessId: effectiveBizId,
      catalog: {
        id: savedCatalog?.metaCatalogId || savedCatalog?.id || catalogId,
        dbId: savedCatalog?.id || null,
        name: savedCatalog?.name || resolvedName,
        wabaId,
        phoneNumberId: matchedWaba?.phoneNumberId,
        channelNumber,
        displayPhone: matchedWaba?.displayPhone,
        businessId: effectiveBizId,
        source: "connected",
        userId,
      },
    });
  } catch (error) {
    console.error("POST /api/catalogs error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process catalogue request" },
      { status: 500 }
    );
  }
}