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

    if (action === "ADD_ITEM") {
      const {
        metaCatalogId,
        retailerId,
        title,
        description,
        price,
        currency = "INR",
        imageUrl,
        productUrl,
        availability = "in stock",
        brand = "Partner Portal",
      } = body;

      const cleanMetaCatalogId = String(metaCatalogId || "").trim();
      const cleanSku = normalizeRetailerId(retailerId);
      const cleanTitle = String(title || "").trim();
      const cleanImageUrl = String(imageUrl || "").trim();
      const numericPrice = Number(price);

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

      const fallbackUrl =
        process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://example.com";

      const batchPayload = {
        item_type: "PRODUCT_ITEM",
        requests: [
          {
            method: "UPDATE",
            retailer_id: cleanSku,
            data: {
              name: cleanTitle,
              description:
                String(description || cleanTitle).trim() || cleanTitle,
              availability:
                availability === "out of stock" ? "out of stock" : "in stock",
              condition: "new",
              price: `${numericPrice.toFixed(2)} ${String(currency || "INR").toUpperCase()}`,
              url: String(productUrl || "").trim() || fallbackUrl,
              image_url: cleanImageUrl,
              brand: String(brand || "Partner Portal").trim(),
            },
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
            error:
              metaData?.error?.message ||
              "Meta items_batch rejected the product.",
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

        const existingItem = await dbAny.catalogItem.findFirst({
          where: {
            catalogId: catalogRecord.id,
            retailerId: cleanSku,
          },
        });

        if (existingItem) {
          await dbAny.catalogItem.update({
            where: { id: existingItem.id },
            data: {
              title: cleanTitle,
              description: String(description || "").trim() || null,
              price: numericPrice,
              currency: String(currency || "INR").toUpperCase(),
              imageUrl: cleanImageUrl,
              availability,
            },
          });
        } else {
          await dbAny.catalogItem.create({
            data: {
              catalogId: catalogRecord.id,
              userId: ownerUserId,
              retailerId: cleanSku,
              title: cleanTitle,
              description: String(description || "").trim() || null,
              price: numericPrice,
              currency: String(currency || "INR").toUpperCase(),
              imageUrl: cleanImageUrl,
              availability,
            },
          });
        }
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
          error:
            catData?.error?.message ||
            "Failed to fetch connected catalogs from Meta.",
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
        `https://graph.facebook.com/${GRAPH_VERSION}/${metaCatalogId}/products?fields=id,retailer_id,name,description,price,currency,image_url,availability&limit=100`,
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
          const itemPayload = {
            title: String(p.name || sku).trim(),
            description: p.description ? String(p.description).trim() : null,
            price: parsedPrice.amount,
            currency: String(
              p.currency || parsedPrice.currency || "INR"
            ).toUpperCase(),
            imageUrl: String(p.image_url || "").trim(),
            availability: String(p.availability || "in stock").trim(),
          };

          const existingItem = await dbAny.catalogItem.findFirst({
            where: {
              catalogId: catalogRecord.id,
              retailerId: sku,
            },
          });

          if (existingItem) {
            await dbAny.catalogItem.update({
              where: { id: existingItem.id },
              data: itemPayload,
            });
          } else {
            await dbAny.catalogItem.create({
              data: {
                catalogId: catalogRecord.id,
                userId: ownerUserId,
                retailerId: sku,
                ...itemPayload,
              },
            });
          }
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