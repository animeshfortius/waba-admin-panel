import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

const GRAPH_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() || "v27.0";

function normalizeRetailerId(raw: unknown): string {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "");
}

function parsePriceAmount(rawPrice: unknown): {
  amount: number;
  currency: string;
} {
  const str = String(rawPrice ?? "0").trim();
  const currencyMatch = str.match(/\b([A-Z]{3})\b/);
  const numericMatch = str.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  return {
    amount: numericMatch ? parseFloat(numericMatch[1]) : 0,
    currency: currencyMatch ? currencyMatch[1] : "INR",
  };
}

function isSuperAdmin(tenant: any): boolean {
  const role = String(tenant?.role || "").toUpperCase();
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

function isVideoMediaUrl(url: string): boolean {
  const clean = url.split("?")[0].toLowerCase();
  return (
    clean.endsWith(".mp4") ||
    clean.endsWith(".mov") ||
    clean.endsWith(".webm")
  );
}

function isPublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function formatMetaError(metaData: any, fallback: string): string {
  const err = metaData?.error;
  if (!err) return fallback;
  const parts = [err.message || fallback];
  if (err.code !== undefined) parts.push(`code=${err.code}`);
  if (err.error_subcode !== undefined) {
    parts.push(`subcode=${err.error_subcode}`);
  }
  return parts.join(" | ");
}

function extractBatchValidationError(metaData: any): string | null {
  const results = Array.isArray(metaData?.validation_status)
    ? metaData.validation_status
    : [];
  for (const entry of results) {
    const errs = Array.isArray(entry?.errors) ? entry.errors : [];
    if (errs.length > 0) {
      const msg = errs
        .map((e: any) => e?.message || e?.title || JSON.stringify(e))
        .join("; ");
      return `Meta item validation failed: ${msg}`;
    }
  }
  return null;
}

async function upsertCatalogItemSafe(
  dbAny: any,
  params: {
    catalogId: string;
    ownerUserId: string;
    retailerId: string;
    fullData: Record<string, any>;
    baseData: Record<string, any>;
  }
) {
  const { catalogId, ownerUserId, retailerId, fullData, baseData } = params;
  const existingItem = await dbAny.catalogItem.findFirst({
    where: { catalogId, retailerId },
  });

  try {
    if (existingItem) {
      await dbAny.catalogItem.update({
        where: { id: existingItem.id },
        data: fullData,
      });
    } else {
      await dbAny.catalogItem.create({
        data: {
          catalogId,
          userId: ownerUserId,
          retailerId,
          ...fullData,
        },
      });
    }
  } catch (err) {
    console.warn("CatalogItem fullData fallback to baseData:", err);
    if (existingItem) {
      await dbAny.catalogItem.update({
        where: { id: existingItem.id },
        data: baseData,
      });
    } else {
      await dbAny.catalogItem.create({
        data: {
          catalogId,
          userId: ownerUserId,
          retailerId,
          ...baseData,
        },
      });
    }
  }
}

export async function GET(req: NextRequest) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const { searchParams } = new URL(req.url);
    const wabaId = String(searchParams.get("wabaId") || "").trim();
    const requestedUserId = String(searchParams.get("userId") || "").trim();

    const scopedUserId = isSuperAdmin(tenant)
      ? requestedUserId || String(tenant.userId || "")
      : String(tenant.userId || "");

    const accountWhere: Record<string, any> = {
      ...ownerWhere,
      ...(scopedUserId ? { userId: scopedUserId } : {}),
      ...(wabaId ? { wabaId } : {}),
    };

    const wabaAccounts = await prisma.wabaAccount.findMany({
      where: accountWhere,
      select: {
        id: true,
        wabaId: true,
        displayPhone: true,
        displayName: true,
        phoneNumberId: true,
        businessId: true,
        userId: true,
      },
    });

    const allowedWabaIds = wabaAccounts.map((a) => a.wabaId);
    const dbAny = prisma as any;
    let catalogs: any[] = [];

    if (dbAny?.catalog?.findMany && allowedWabaIds.length > 0) {
      catalogs = await dbAny.catalog.findMany({
        where: {
          ...(scopedUserId ? { userId: scopedUserId } : ownerWhere),
          wabaId: { in: allowedWabaIds },
        },
        include: {
          items: {
            orderBy: { updatedAt: "desc" },
          },
          dataFeeds: {
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { updatedAt: "desc" },
      });
    }

    return NextResponse.json({
      success: true,
      wabaAccounts,
      catalogs,
    });
  } catch (error: any) {
    console.error("Catalog GET Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load catalogs" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const body = await req.json();
    const { action = "SYNC", wabaId, userId: requestedUserId } = body;

    const cleanWabaId = String(wabaId || "").trim();
    if (!cleanWabaId) {
      return NextResponse.json(
        { success: false, error: "wabaId is required." },
        { status: 400 }
      );
    }

    const scopedUserId = isSuperAdmin(tenant)
      ? String(requestedUserId || tenant.userId || "").trim()
      : String(tenant.userId || "").trim();

    const wabaAccount = await prisma.wabaAccount.findFirst({
      where: {
        ...ownerWhere,
        ...(scopedUserId ? { userId: scopedUserId } : {}),
        OR: [{ wabaId: cleanWabaId }, { id: cleanWabaId }],
      },
    });

    const oauthCookieToken = String(
      req.cookies.get("meta_catalog_oauth_token")?.value || ""
    ).trim();
    const accessToken = String(wabaAccount?.accessToken || "").trim();
    const graphToken = accessToken || oauthCookieToken;

    if (!wabaAccount || !graphToken) {
      return NextResponse.json(
        {
          success: false,
          error: "Connected WABA account or Access Token not found.",
        },
        { status: 404 }
      );
    }

    const actualWabaId = wabaAccount.wabaId;
    const ownerUserId = wabaAccount.userId || tenant.userId;
    const dbAny = prisma as any;

    if (action === "CONNECT" || action === "CONNECT_CATALOG") {
      const cleanMetaCatalogId = String(
        body.metaCatalogId || body.catalogId || ""
      ).trim();
      if (!cleanMetaCatalogId) {
        return NextResponse.json(
          { success: false, error: "catalogId / metaCatalogId is required." },
          { status: 400 }
        );
      }

      const selectedBusinessId =
        String(body.businessId || "").trim() || wabaAccount.businessId;

      let metaCheckData: any = null;
      let metaCheckOk = false;

      const tokensToTry = Array.from(
        new Set([accessToken, oauthCookieToken].filter(Boolean))
      );

      for (const tok of tokensToTry) {
        const res = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/${cleanMetaCatalogId}?fields=id,name`,
          {
            headers: { Authorization: `Bearer ${tok}` },
            signal: AbortSignal.timeout(20000),
          }
        );
        const json = await res.json();
        if (res.ok && !json?.error) {
          metaCheckOk = true;
          metaCheckData = json;
          break;
        }
        metaCheckData = json;
      }

      if (!metaCheckOk) {
        return NextResponse.json(
          {
            success: false,
            error: formatMetaError(
              metaCheckData,
              "Unable to verify Meta Catalog ID with WABA or OAuth token."
            ),
            details: metaCheckData,
          },
          { status: 400 }
        );
      }

      // Link catalog to WABA on Meta (best-effort if already linked)
      await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${actualWabaId}/product_catalogs`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${graphToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ catalog_id: cleanMetaCatalogId }),
          signal: AbortSignal.timeout(20000),
        }
      ).catch(() => null);

      // Enable Cart & Catalog storefront visibility on phone number
      let commerceSettingsUpdated = false;
      if (wabaAccount.phoneNumberId && accessToken) {
        const settingsRes = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/${wabaAccount.phoneNumberId}/whatsapp_commerce_settings`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              is_cart_enabled: true,
              is_catalog_visible: true,
            }),
            signal: AbortSignal.timeout(20000),
          }
        ).catch(() => null);
        commerceSettingsUpdated = Boolean(settingsRes?.ok);
      }

      const catalogName =
        String(
          body.catalogName || body.name || metaCheckData?.name || ""
        ).trim() || `Catalog_${cleanMetaCatalogId}`;
      const cleanCurrency = String(body.currency || "INR").toUpperCase();

      if (dbAny?.catalog) {
        const existingCat = await dbAny.catalog.findFirst({
          where: {
            OR: [
              { metaCatalogId: cleanMetaCatalogId },
              { userId: ownerUserId, metaCatalogId: cleanMetaCatalogId },
            ],
          },
        });

        const catData = {
          userId: ownerUserId,
          wabaAccountId: wabaAccount.id,
          wabaId: actualWabaId,
          phoneNumberId: wabaAccount.phoneNumberId,
          businessId: selectedBusinessId,
          metaCatalogId: cleanMetaCatalogId,
          name: catalogName,
          currency: cleanCurrency,
          syncSource: "META",
          lastSyncedAt: new Date(),
          isConnected: true,
        };

        if (existingCat) {
          await dbAny.catalog.update({
            where: { id: existingCat.id },
            data: catData,
          });
        } else {
          await dbAny.catalog.create({ data: catData });
        }
      }

      const res = NextResponse.json({
        success: true,
        metaCatalogId: cleanMetaCatalogId,
        businessId: selectedBusinessId,
        commerceSettingsUpdated,
        message: `Connected catalog "${catalogName}" (${cleanMetaCatalogId}) to WABA ${actualWabaId}.`,
      });
      res.cookies.delete("meta_discovered_catalogs");
      return res;
    }

    if (action === "ADD_ITEM") {
      const {
        metaCatalogId,
        retailerId,
        title,
        description,
        price,
        salePrice,
        currency = "INR",
        imageUrl,
        productUrl,
        availability = "in stock",
        condition = "new",
        visibility = "published",
        brand = "Partner Portal",
        category = "",
      } = body;

      const cleanMetaCatalogId = String(metaCatalogId || "").trim();
      const cleanSku = normalizeRetailerId(retailerId);
      const cleanTitle = String(title || "").trim();
      const cleanImageUrl = String(imageUrl || "").trim();
      const numericPrice = Number(price);
      const numericSalePrice =
        salePrice !== undefined && String(salePrice).trim() !== ""
          ? Number(salePrice)
          : null;

      if (
        !cleanMetaCatalogId ||
        !cleanSku ||
        !cleanTitle ||
        !cleanImageUrl ||
        !Number.isFinite(numericPrice) ||
        numericPrice <= 0
      ) {
        return NextResponse.json(
          {
            success: false,
            error:
              "metaCatalogId, retailerId (SKU), title, valid price, and imageUrl are required.",
          },
          { status: 400 }
        );
      }

      if (isVideoMediaUrl(cleanImageUrl)) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Meta Catalog requires an image URL (JPG, PNG, WEBP, GIF) for image_url.",
          },
          { status: 400 }
        );
      }

      if (!isPublicHttpUrl(cleanImageUrl)) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Meta Catalog requires a publicly reachable http(s) image_url.",
          },
          { status: 400 }
        );
      }

      const fallbackUrl =
        process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://example.com";
      const cleanCurrency = String(currency || "INR").toUpperCase();
      const rawProductUrl = String(productUrl || body.link || "").trim();
      const cleanProductUrl = isPublicHttpUrl(rawProductUrl)
        ? rawProductUrl
        : isPublicHttpUrl(fallbackUrl)
        ? fallbackUrl
        : "https://example.com";
      const cleanBrand = String(brand || "Partner Portal").trim();
      const cleanCategory = String(category || "").trim();
      const cleanAvailability = String(availability || "in stock").trim();
      const cleanCondition = String(condition || "new").trim();
      const cleanVisibility = String(visibility || "published").trim();

      const itemData: Record<string, any> = {
        name: cleanTitle,
        description: String(description || cleanTitle).trim() || cleanTitle,
        availability: cleanAvailability,
        condition: cleanCondition,
        visibility: cleanVisibility,
        price: `${numericPrice.toFixed(2)} ${cleanCurrency}`,
        url: cleanProductUrl,
        image_url: cleanImageUrl,
        brand: cleanBrand,
      };

      if (
        numericSalePrice !== null &&
        Number.isFinite(numericSalePrice) &&
        numericSalePrice > 0
      ) {
        itemData.sale_price = `${numericSalePrice.toFixed(2)} ${cleanCurrency}`;
      }
      if (cleanCategory) itemData.google_product_category = cleanCategory;

      const batchPayload = {
        item_type: "PRODUCT_ITEM",
        requests: [
          {
            method: "UPDATE",
            retailer_id: cleanSku,
            data: itemData,
          },
        ],
      };

      const metaRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${cleanMetaCatalogId}/items_batch`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${graphToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(batchPayload),
          signal: AbortSignal.timeout(20000),
        }
      );

      const metaData = await metaRes.json();
      const batchValidationError = extractBatchValidationError(metaData);

      if (!metaRes.ok || metaData?.error || batchValidationError) {
        const errMsg =
          batchValidationError ||
          formatMetaError(metaData, "Meta items_batch rejected the product.");

        if (dbAny?.catalog && dbAny?.catalogItem) {
          const catalogRecord = await dbAny.catalog.findFirst({
            where: { metaCatalogId: cleanMetaCatalogId },
          });
          if (catalogRecord) {
            await upsertCatalogItemSafe(dbAny, {
              catalogId: catalogRecord.id,
              ownerUserId,
              retailerId: cleanSku,
              fullData: {
                title: cleanTitle,
                description: String(description || "").trim() || null,
                price: numericPrice,
                salePrice: numericSalePrice,
                link: cleanProductUrl,
                imageUrl: cleanImageUrl,
                category: cleanCategory || null,
                condition: cleanCondition,
                availability: cleanAvailability,
                visibility: cleanVisibility,
                brand: cleanBrand,
                metaSyncStatus: "FAILED",
                metaError: errMsg,
              },
              baseData: {
                title: cleanTitle,
                price: numericPrice,
                imageUrl: cleanImageUrl,
                availability: cleanAvailability,
                metaSyncStatus: "FAILED",
                metaError: errMsg,
              },
            });
          }
        }

        return NextResponse.json(
          { success: false, error: errMsg, details: metaData },
          { status: 400 }
        );
      }

      if (dbAny?.catalog && dbAny?.catalogItem) {
        let catalogRecord = await dbAny.catalog.findFirst({
          where: { metaCatalogId: cleanMetaCatalogId },
        });

        if (!catalogRecord) {
          catalogRecord = await dbAny.catalog.create({
            data: {
              userId: ownerUserId,
              wabaAccountId: wabaAccount.id,
              wabaId: actualWabaId,
              phoneNumberId: wabaAccount.phoneNumberId,
              businessId: wabaAccount.businessId,
              metaCatalogId: cleanMetaCatalogId,
              name: `Catalog_${cleanMetaCatalogId}`,
              currency: cleanCurrency,
              syncSource: "META",
              lastSyncedAt: new Date(),
              isConnected: true,
            },
          });
        }

        const baseItemPayload = {
          title: cleanTitle,
          description: String(description || "").trim() || null,
          price: numericPrice,
          imageUrl: cleanImageUrl,
          availability: cleanAvailability,
          metaSyncStatus: "SYNCED",
          metaError: null,
        };

        const fullItemPayload = {
          ...baseItemPayload,
          salePrice: numericSalePrice,
          link: cleanProductUrl,
          category: cleanCategory || null,
          condition: cleanCondition,
          visibility: cleanVisibility,
          brand: cleanBrand,
          contentId: Array.isArray(metaData?.handles)
            ? String(metaData.handles[0] || "")
            : null,
        };

        await upsertCatalogItemSafe(dbAny, {
          catalogId: catalogRecord.id,
          ownerUserId,
          retailerId: cleanSku,
          fullData: fullItemPayload,
          baseData: baseItemPayload,
        });
      }

      return NextResponse.json({
        success: true,
        retailerId: cleanSku,
        handles: metaData?.handles || [],
        message: `Product "${cleanTitle}" (${cleanSku}) synced to Meta Catalog.`,
      });
    }

    // Default action: SYNC
    const catRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${actualWabaId}/product_catalogs?fields=id,name,product_count`,
      {
        headers: { Authorization: `Bearer ${graphToken}` },
        signal: AbortSignal.timeout(20000),
      }
    );

    const catData = await catRes.json();
    if (!catRes.ok || catData?.error) {
      return NextResponse.json(
        {
          success: false,
          error: formatMetaError(
            catData,
            "Failed to fetch connected catalogs from Meta."
          ),
          details: catData,
        },
        { status: 400 }
      );
    }

    const metaCatalogs: any[] = Array.isArray(catData?.data) ? catData.data : [];
    if (metaCatalogs.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No catalog linked to this WABA in Meta Commerce / WhatsApp Manager.",
        },
        { status: 404 }
      );
    }

    let syncedCatalogCount = 0;
    let syncedItemCount = 0;

    for (const mc of metaCatalogs) {
      const metaCatalogId = String(mc.id || "").trim();
      if (!metaCatalogId) continue;

      let catalogRecord: any = null;
      if (dbAny?.catalog) {
        const existingCat = await dbAny.catalog.findFirst({
          where: { metaCatalogId },
        });

        const catPayload = {
          userId: ownerUserId,
          wabaAccountId: wabaAccount.id,
          wabaId: actualWabaId,
          phoneNumberId: wabaAccount.phoneNumberId,
          businessId: wabaAccount.businessId,
          metaCatalogId,
          name: mc.name || existingCat?.name || `Catalog_${metaCatalogId}`,
          syncSource: "META",
          lastSyncedAt: new Date(),
          isConnected: true,
        };

        catalogRecord = existingCat
          ? await dbAny.catalog.update({
              where: { id: existingCat.id },
              data: catPayload,
            })
          : await dbAny.catalog.create({ data: catPayload });
      }

      syncedCatalogCount++;

      const prodRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${metaCatalogId}/products?fields=id,retailer_id,name,description,price,sale_price,currency,image_url,url,brand,category,condition,availability,visibility&limit=100`,
        {
          headers: { Authorization: `Bearer ${graphToken}` },
          signal: AbortSignal.timeout(20000),
        }
      );

      const prodData = await prodRes.json();
      const products: any[] = Array.isArray(prodData?.data) ? prodData.data : [];

      if (catalogRecord && dbAny?.catalogItem) {
        for (const p of products) {
          const sku = normalizeRetailerId(p.retailer_id || p.id);
          if (!sku) continue;

          const parsedPrice = parsePriceAmount(p.price);
          const parsedSale = p.sale_price
            ? parsePriceAmount(p.sale_price).amount
            : null;

          const baseItemPayload = {
            title: String(p.name || sku).trim(),
            description: p.description ? String(p.description).trim() : null,
            price: parsedPrice.amount,
            imageUrl: String(p.image_url || "").trim(),
            availability: String(p.availability || "in stock").trim(),
            metaSyncStatus: "SYNCED",
            metaError: null,
          };

          const fullItemPayload = {
            ...baseItemPayload,
            salePrice: parsedSale,
            link: p.url ? String(p.url).trim() : null,
            brand: p.brand ? String(p.brand).trim() : null,
            category: p.category ? String(p.category).trim() : null,
            condition: p.condition ? String(p.condition).trim() : "new",
            visibility: p.visibility ? String(p.visibility).trim() : "published",
            contentId: p.id ? String(p.id) : null,
          };

          await upsertCatalogItemSafe(dbAny, {
            catalogId: catalogRecord.id,
            ownerUserId,
            retailerId: sku,
            fullData: fullItemPayload,
            baseData: baseItemPayload,
          });
          syncedItemCount++;
        }
      }
    }

    return NextResponse.json({
      success: true,
      syncedCatalogCount,
      syncedItemCount,
      message: `Synced ${syncedCatalogCount} catalog(s) and ${syncedItemCount} product(s) from Meta.`,
    });
  } catch (error: any) {
    console.error("Catalog Sync POST Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}