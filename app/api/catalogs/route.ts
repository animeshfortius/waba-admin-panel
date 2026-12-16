import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION
  ? process.env.META_GRAPH_API_VERSION
  : "v21.0";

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

  // 1. Check WABA owner_business_info / fields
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

  // 2. Check /me/businesses and owned_whatsapp_business_accounts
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

  // 3. Check debug_token granular_scopes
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

    if (mode === "products" && catalogId) {
      const dbAny = prisma as any;
      let dbItems: any[] = [];
      try {
        if (dbAny?.catalogItem?.findMany) {
          dbItems = await dbAny.catalogItem.findMany({
            where: {
              userId,
              OR: [{ catalogId }, { catalog: { metaCatalogId: catalogId } }],
            },
            orderBy: { updatedAt: "desc" },
          });
        }
      } catch (dbErr) {
        console.warn("DB catalogItem lookup failed:", dbErr);
      }

      if (primaryToken) {
        try {
          const pRes = await fetch(
            `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
              catalogId
            )}/products?fields=id,retailer_id,name,description,price,currency,availability,visibility,url,image_url,brand&limit=100&access_token=${encodeURIComponent(
              primaryToken
            )}`,
            { cache: "no-store" }
          );
          if (pRes.ok) {
            const pJson = await pRes.json();
            const products = Array.isArray(pJson?.data)
              ? pJson.data.map((item: any) => ({
                  id: String(item.id || ""),
                  retailerId: String(item.retailer_id || item.id || ""),
                  name: String(item.name || "Untitled Product"),
                  description: String(item.description || ""),
                  price: String(item.price || ""),
                  currency: String(item.currency || "INR"),
                  availability: String(item.availability || "in stock"),
                  visibility: String(item.visibility || "published"),
                  url: String(item.url || ""),
                  imageUrl: String(item.image_url || ""),
                  brand: String(item.brand || ""),
                  source: "meta",
                }))
              : [];
            return NextResponse.json({
              success: true,
              products: products.length > 0 ? products : dbItems,
            });
          }
        } catch (err) {
          console.warn("Meta catalog products fetch failed:", err);
        }
      }

      return NextResponse.json({ success: true, products: dbItems });
    }

    if (mode === "feeds" && catalogId) {
      const dbAny = prisma as any;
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

      if (primaryToken) {
        try {
          const fRes = await fetch(
            `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
              catalogId
            )}/product_feeds?fields=id,name,schedule,latest_upload&access_token=${encodeURIComponent(
              primaryToken
            )}`,
            { cache: "no-store" }
          );
          if (fRes.ok) {
            const fJson = await fRes.json();
            const metaFeeds = Array.isArray(fJson?.data)
              ? fJson.data.map((f: any) => ({
                  id: String(f.id || ""),
                  name: String(f.name || "Data Feed"),
                  catalogId,
                  lastUpdate:
                    f?.latest_upload?.end_time ||
                    f?.schedule?.interval ||
                    "Synced via Meta",
                  source: "meta",
                }))
              : [];
            return NextResponse.json({
              success: true,
              feeds: [...dbFeeds, ...metaFeeds],
            });
          }
        } catch (err) {
          console.warn("Meta catalog feeds fetch failed:", err);
        }
      }

      return NextResponse.json({ success: true, feeds: dbFeeds });
    }

    const catalogs: Array<{
      id: string;
      dbId?: string;
      name: string;
      productCount?: number;
      wabaId: string;
      phoneNumberId?: string;
      channelNumber: number;
      displayPhone?: string;
      source?: string;
    }> = [];

    try {
      const dbAny = prisma as any;
      if (dbAny?.catalog?.findMany) {
        const dbCatalogs = await dbAny.catalog.findMany({
          where: {
            userId,
            wabaId: { in: targetWabas.map((w) => w.wabaId) },
          },
          include: {
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: "desc" },
        });
        for (const c of dbCatalogs) {
          const wInfo = targetWabas.find((w) => w.wabaId === c.wabaId);
          catalogs.push({
            id: String(c.metaCatalogId || c.id),
            dbId: String(c.id),
            name: String(c.name),
            productCount:
              typeof c?._count?.items === "number" ? c._count.items : undefined,
            wabaId: String(c.wabaId),
            phoneNumberId: c.phoneNumberId || wInfo?.phoneNumberId,
            channelNumber: Number(c.channelNumber || wInfo?.channelNumber || 1),
            displayPhone: wInfo?.displayPhone,
            source: "database",
          });
        }
      }
    } catch (dbErr) {
      console.warn("DB catalog lookup failed:", dbErr);
    }

    for (const waba of targetWabas) {
      const token = String(
        waba.accessToken || process.env.META_SYSTEM_USER_TOKEN || ""
      ).trim();
      const bizId =
        waba.wabaId === primaryWaba?.wabaId && resolvedBizId
          ? resolvedBizId
          : String(waba.businessId || "").trim();

      let wabaFoundCount = 0;

      if (token) {
        try {
          const res = await fetch(
            `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
              waba.wabaId
            )}/product_catalogs?fields=id,name,product_count&access_token=${encodeURIComponent(
              token
            )}`,
            { cache: "no-store" }
          );

          if (res.ok) {
            const json = await res.json();
            if (json && Array.isArray(json.data)) {
              for (const item of json.data) {
                if (item?.id) {
                  wabaFoundCount++;
                  catalogs.push({
                    id: String(item.id),
                    name: String(item.name || `Catalog ${item.id}`),
                    productCount:
                      typeof item.product_count === "number"
                        ? item.product_count
                        : undefined,
                    wabaId: waba.wabaId,
                    phoneNumberId: waba.phoneNumberId,
                    channelNumber: waba.channelNumber,
                    displayPhone: waba.displayPhone,
                    source: "meta_waba",
                  });
                }
              }
            }
          }
        } catch (err) {
          console.warn(
            `Meta catalog fetch failed for WABA ${waba.wabaId}:`,
            err
          );
        }
      }

      if (wabaFoundCount === 0 && token && bizId) {
        try {
          const bizRes = await fetch(
            `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
              bizId
            )}/owned_product_catalogs?fields=id,name,product_count&access_token=${encodeURIComponent(
              token
            )}`,
            { cache: "no-store" }
          );

          if (bizRes.ok) {
            const bizJson = await bizRes.json();
            if (bizJson && Array.isArray(bizJson.data)) {
              for (const item of bizJson.data) {
                if (item?.id) {
                  catalogs.push({
                    id: String(item.id),
                    name: String(item.name || `Catalog ${item.id}`),
                    productCount:
                      typeof item.product_count === "number"
                        ? item.product_count
                        : undefined,
                    wabaId: waba.wabaId,
                    phoneNumberId: waba.phoneNumberId,
                    channelNumber: waba.channelNumber,
                    displayPhone: waba.displayPhone,
                    source: "meta_business",
                  });
                }
              }
            }
          }
        } catch (err) {
          console.warn(
            `Meta business catalog fetch failed for WABA ${waba.wabaId}:`,
            err
          );
        }
      }
    }

    const uniqueCatalogs = Array.from(
      new Map(catalogs.map((c) => [`${c.wabaId}:${c.id}`, c])).values()
    ).filter((c) => allowedWabaIds.has(c.wabaId));

    return NextResponse.json({
      success: true,
      catalogs: uniqueCatalogs,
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
    const channelParam = String(body?.channelNumber ?? body?.channel ?? "").trim();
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

    if (action === "create_meta_catalog") {
      const catalogName = String(body?.name || "").trim();
      const vertical = String(body?.vertical || "commerce").trim();

      if (!catalogName) {
        return NextResponse.json(
          { success: false, error: "Catalog name is required." },
          { status: 400 }
        );
      }

      if (!token) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Meta access token not found for this channel/account. Please link an existing Meta Catalogue ID or configure token.",
          },
          { status: 400 }
        );
      }

      const bizId = await detectBusinessIdFromWaba(matchedWaba, token);
      if (bizId && !matchedWaba.businessId) {
        await persistDetectedBusinessId(matchedWaba, bizId);
      }

      if (!bizId) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Could not auto-detect Meta Business ID from this WABA token. Check that token has business_management / catalog_management access.",
          },
          { status: 400 }
        );
      }

      const createRes = await fetch(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
          bizId
        )}/owned_product_catalogs`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            access_token: token,
            name: catalogName,
            vertical,
          }),
        }
      );

      const createJson = await createRes.json().catch(() => ({}));
      if (!createRes.ok || !createJson?.id) {
        return NextResponse.json(
          {
            success: false,
            error:
              createJson?.error?.message ||
              "Meta Graph API rejected catalog creation. Ensure token has catalog_management permission.",
          },
          { status: 400 }
        );
      }

      const createdMetaCatalogId = String(createJson.id);
      let savedCatalog: any = null;

      if (dbAny?.catalog?.upsert) {
        savedCatalog = await dbAny.catalog.upsert({
          where: {
            userId_wabaId_channelNumber_name: {
              userId,
              wabaId,
              channelNumber,
              name: catalogName,
            },
          },
          update: {
            wabaAccountId: matchedWaba.id || null,
            phoneNumberId: matchedWaba.phoneNumberId || null,
            metaCatalogId: createdMetaCatalogId,
            isConnected: true,
          },
          create: {
            userId,
            wabaAccountId: matchedWaba.id || null,
            wabaId,
            phoneNumberId: matchedWaba.phoneNumberId || null,
            channelNumber,
            metaCatalogId: createdMetaCatalogId,
            name: catalogName,
            currency: String(body?.currency || "INR").trim() || "INR",
            isConnected: true,
          },
        });
      }

      return NextResponse.json({
        success: true,
        metaSynced: true,
        metaBusinessId: bizId,
        catalog: {
          id: createdMetaCatalogId,
          dbId: savedCatalog?.id || null,
          name: savedCatalog?.name || catalogName,
          wabaId,
          phoneNumberId: matchedWaba?.phoneNumberId,
          channelNumber,
          displayPhone: matchedWaba?.displayPhone,
          source: "meta_created",
          userId,
        },
      });
    }

    if (action === "add_items_batch") {
      const targetCatalogId = String(body?.catalogId || "").trim();
      const rawItems = Array.isArray(body?.items) ? body.items : [];

      if (!targetCatalogId) {
        return NextResponse.json(
          { success: false, error: "Please select a catalog" },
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
      if (dbAny?.catalog?.findFirst && dbAny?.catalog?.create) {
        dbCatalog = await dbAny.catalog.findFirst({
          where: {
            userId,
            OR: [{ id: targetCatalogId }, { metaCatalogId: targetCatalogId }],
          },
        });
        if (!dbCatalog) {
          dbCatalog = await dbAny.catalog.create({
            data: {
              userId,
              wabaAccountId: matchedWaba.id || null,
              wabaId,
              phoneNumberId: matchedWaba.phoneNumberId || null,
              channelNumber,
              metaCatalogId: targetCatalogId,
              name:
                String(body?.catalogName || "").trim() ||
                `Catalog (${targetCatalogId})`,
              currency: String(rawItems[0]?.currency || "INR").trim() || "INR",
              isConnected: Boolean(token),
            },
          });
        }
      }

      const requestsPayload = rawItems.map((item: any, idx: number) => {
        const retailerId = String(
          item.retailerId || item.contentId || `SKU_${Date.now()}_${idx + 1}`
        ).trim();
        const priceNum = Number(item.price || 0);
        const currency = String(item.currency || "INR").trim();

        return {
          method: "UPDATE",
          retailer_id: retailerId,
          data: {
            name: String(item.title || `Item ${idx + 1}`).trim(),
            description: String(item.description || "").trim(),
            url: String(item.link || "https://fortius.in.net").trim(),
            image_url: String(item.imageUrl || "").trim() || undefined,
            price: `${Math.round(priceNum * 100)} ${currency}`,
            availability:
              item.availability === "out_of_stock" ? "out of stock" : "in stock",
            condition: String(item.condition || "new").toLowerCase(),
            brand: String(item.brand || "").trim() || undefined,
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
        const batchRes = await fetch(
          `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
            targetCatalogId
          )}/batch`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              access_token: token,
              allow_upsert: true,
              requests: requestsPayload,
            }),
          }
        );

        const batchJson = await batchRes.json().catch(() => ({}));
        if (!batchRes.ok) {
          metaErrorMessage =
            batchJson?.error?.message ||
            "Meta Graph API rejected catalog batch items";
        } else {
          syncedToMeta = true;
          metaResponse = batchJson;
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

          await dbAny.catalogItem.upsert({
            where: {
              catalogId_retailerId: {
                catalogId: dbCatalog.id,
                retailerId: reqItem.retailer_id,
              },
            },
            update: {
              title: String(item.title || `Item ${idx + 1}`).trim(),
              description: String(item.description || "").trim() || null,
              link: String(item.link || "").trim() || null,
              imageUrl: String(item.imageUrl || "").trim() || null,
              price: Number.isNaN(priceNum) ? 0 : priceNum,
              salePrice:
                salePriceNum !== null && !Number.isNaN(salePriceNum)
                  ? salePriceNum
                  : null,
              condition: String(item.condition || "new").toLowerCase(),
              availability:
                item.availability === "out_of_stock"
                  ? "out of stock"
                  : "in stock",
              status: String(item.status || "active").toLowerCase(),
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
            },
            create: {
              catalogId: dbCatalog.id,
              userId,
              retailerId: reqItem.retailer_id,
              title: String(item.title || `Item ${idx + 1}`).trim(),
              description: String(item.description || "").trim() || null,
              link: String(item.link || "").trim() || null,
              imageUrl: String(item.imageUrl || "").trim() || null,
              price: Number.isNaN(priceNum) ? 0 : priceNum,
              salePrice:
                salePriceNum !== null && !Number.isNaN(salePriceNum)
                  ? salePriceNum
                  : null,
              condition: String(item.condition || "new").toLowerCase(),
              availability:
                item.availability === "out_of_stock"
                  ? "out of stock"
                  : "in stock",
              status: String(item.status || "active").toLowerCase(),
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
            },
          });
        }
      }

      if (token && metaErrorMessage) {
        return NextResponse.json(
          {
            success: false,
            savedToDb: Boolean(dbCatalog),
            error: metaErrorMessage,
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        syncedToMeta,
        savedToDb: Boolean(dbCatalog),
        count: rawItems.length,
        channelNumber,
        metaResponse,
        message: syncedToMeta
          ? "Items saved to DB and synced to Meta Commerce Manager."
          : "Items saved to DB. Configure Meta access token to push directly to Meta Commerce Manager.",
      });
    }

    const rawId = body ? (body.catalogId ? body.catalogId : body.id) : "";
    const catalogId = String(rawId ? rawId : "").trim();
    const name = String(body && body.name ? body.name : "").trim();

    if (!catalogId && !name) {
      return NextResponse.json(
        { success: false, error: "Please provide catalogId or catalog name" },
        { status: 400 }
      );
    }

    const resolvedId = catalogId
      ? catalogId
      : name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const resolvedName = name ? name : `Catalog (${resolvedId})`;

    let savedCatalog: any = null;

    if (dbAny?.catalog?.upsert) {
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
          metaCatalogId: catalogId || undefined,
          isConnected: true,
        },
        create: {
          userId,
          wabaAccountId: matchedWaba.id || null,
          wabaId,
          phoneNumberId: matchedWaba.phoneNumberId || null,
          channelNumber,
          metaCatalogId: catalogId || null,
          name: resolvedName,
          currency: String(body?.currency || "INR").trim() || "INR",
          isConnected: true,
        },
      });
    }

    return NextResponse.json({
      success: true,
      catalog: {
        id: savedCatalog?.metaCatalogId || savedCatalog?.id || resolvedId,
        dbId: savedCatalog?.id || null,
        name: savedCatalog?.name || resolvedName,
        wabaId,
        phoneNumberId: matchedWaba?.phoneNumberId,
        channelNumber,
        displayPhone: matchedWaba?.displayPhone,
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