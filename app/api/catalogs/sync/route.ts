import { NextResponse } from "next/server";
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
  } catch {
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

export async function GET(req: Request) {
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

export async function POST(req: Request) {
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

    const accessToken = String(wabaAccount?.accessToken || "").trim();
    if (!wabaAccount || !accessToken) {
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

    if (action === "CONNECT_CATALOG") {
      const cleanMetaCatalogId = String(body.metaCatalogId || "").trim();
      if (!cleanMetaCatalogId) {
        return NextResponse.json(
          { success: false, error: "metaCatalogId is required." },
          { status: 400 }
        );
      }

      const metaCheckRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${cleanMetaCatalogId}?fields=id,name`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(20000),
        }
      );
      const metaCheckData = await metaCheckRes.json();

      if (!metaCheckRes.ok || metaCheckData?.error) {
        return NextResponse.json(
          {
            success: false,
            error: formatMetaError(
              metaCheckData,
              "Unable to verify Meta Catalog ID with this WABA access token."
            ),
            details: metaCheckData,
          },
          { status: 400 }
        );
      }

      const catalogName =
        String(body.name || metaCheckData?.name || "").trim() ||
        `Catalog_${cleanMetaCatalogId}`;

      if (dbAny?.catalog) {
        const existingCat = await dbAny.catalog.findFirst({
          where: {
            userId: ownerUserId,
            metaCatalogId: cleanMetaCatalogId,
          },
        });

        if (existingCat) {
          await dbAny.catalog.update({
            where: { id: existingCat.id },
            data: {
              wabaId: actualWabaId,
              name: catalogName,
            },
          });
        } else {
          await dbAny.catalog.create({
            data: {
              userId: ownerUserId,
              wabaId: actualWabaId,
              metaCatalogId: cleanMetaCatalogId,
              name: catalogName,
            },
          });
        }
      }

      return NextResponse.json({
        success: true,
        metaCatalogId: cleanMetaCatalogId,
        message: `Connected catalog "${catalogName}" (${cleanMetaCatalogId}) to WABA ${actualWabaId}.`,
      });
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
        gtin = "",
        mpn = "",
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
              "Meta Catalog requires an image URL (JPG, PNG, WEBP, GIF) for image_url. Please upload an image thumbnail for catalog sync.",
          },
          { status: 400 }
        );
      }

      if (!isPublicHttpUrl(cleanImageUrl)) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Meta Catalog requires a publicly reachable http(s) image_url (relative paths like /uploads/... or localhost are not accepted by Meta).",
          },
          { status: 400 }
        );
      }

      const fallbackUrl =
        process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://example.com";
      const cleanCurrency = String(currency || "INR").toUpperCase();
      const rawProductUrl = String(productUrl || "").trim();
      const cleanProductUrl = isPublicHttpUrl(rawProductUrl)
        ? rawProductUrl
        : isPublicHttpUrl(fallbackUrl)
        ? fallbackUrl
        : "https://example.com";
      const cleanBrand = String(brand || "Partner Portal").trim();
      const cleanCategory = String(category || "").trim();
      const cleanGtin = String(gtin || "").trim();
      const cleanMpn = String(mpn || "").trim();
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
      if (cleanGtin) itemData.gtin = cleanGtin;
      if (cleanMpn) itemData.mpn = cleanMpn;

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
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(batchPayload),
          signal: AbortSignal.timeout(20000),
        }
      );

      const metaData = await metaRes.json();
      if (!metaRes.ok || metaData?.error) {
        return NextResponse.json(
          {
            success: false,
            error: formatMetaError(
              metaData,
              "Meta items_batch rejected the product."
            ),
            details: metaData,
          },
          { status: 400 }
        );
      }

      const batchValidationError = extractBatchValidationError(metaData);
      if (batchValidationError) {
        return NextResponse.json(
          {
            success: false,
            error: batchValidationError,
            details: metaData,
          },
          { status: 400 }
        );
      }

      if (dbAny?.catalog && dbAny?.catalogItem) {
        let catalogRecord = await dbAny.catalog.findFirst({
          where: {
            userId: ownerUserId,
            metaCatalogId: cleanMetaCatalogId,
          },
        });

        if (!catalogRecord) {
          catalogRecord = await dbAny.catalog.create({
            data: {
              userId: ownerUserId,
              wabaId: actualWabaId,
              metaCatalogId: cleanMetaCatalogId,
              name: `Catalog_${cleanMetaCatalogId}`,
            },
          });
        }

        const baseItemPayload = {
          title: cleanTitle,
          description: String(description || "").trim() || null,
          price: numericPrice,
          currency: cleanCurrency,
          imageUrl: cleanImageUrl,
          availability: cleanAvailability,
        };

        const fullItemPayload = {
          ...baseItemPayload,
          salePrice: numericSalePrice,
          productUrl: cleanProductUrl,
          brand: cleanBrand,
          category: cleanCategory || null,
          condition: cleanCondition,
          visibility: cleanVisibility,
          gtin: cleanGtin || null,
          mpn: cleanMpn || null,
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

    const catRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${actualWabaId}/product_catalogs?fields=id,name,product_count`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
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
          where: {
            userId: ownerUserId,
            metaCatalogId,
          },
        });

        if (existingCat) {
          catalogRecord = await dbAny.catalog.update({
            where: { id: existingCat.id },
            data: {
              wabaId: actualWabaId,
              name: mc.name || existingCat.name || `Catalog_${metaCatalogId}`,
            },
          });
        } else {
          catalogRecord = await dbAny.catalog.create({
            data: {
              userId: ownerUserId,
              wabaId: actualWabaId,
              metaCatalogId,
              name: mc.name || `Catalog_${metaCatalogId}`,
            },
          });
        }
      }

      syncedCatalogCount++;

      const prodRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${metaCatalogId}/products?fields=id,retailer_id,name,description,price,sale_price,currency,image_url,url,brand,category,condition,availability,visibility&limit=100`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(20000),
        }
      );

      const prodData = await prodRes.json();
      const products: any[] = Array.isArray(prodData?.data) ? prodData.data : [];

      if (catalogRecord && dbAny?.catalogItem) {
        for (const p of products) {
          const sku = String(p.retailer_id || "").trim();
          if (!sku) continue;

          const parsedPrice = parsePriceAmount(p.price);
          const parsedSale = p.sale_price
            ? parsePriceAmount(p.sale_price).amount
            : null;
          const baseItemPayload = {
            title: String(p.name || sku).trim(),
            description: p.description ? String(p.description).trim() : null,
            price: parsedPrice.amount,
            currency: String(
              p.currency || parsedPrice.currency || "INR"
            ).toUpperCase(),
            imageUrl: String(p.image_url || "").trim(),
            availability: String(p.availability || "in stock").trim(),
          };

          const fullItemPayload = {
            ...baseItemPayload,
            salePrice: parsedSale,
            productUrl: p.url ? String(p.url).trim() : null,
            brand: p.brand ? String(p.brand).trim() : null,
            category: p.category ? String(p.category).trim() : null,
            condition: p.condition ? String(p.condition).trim() : "new",
            visibility: p.visibility ? String(p.visibility).trim() : "published",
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