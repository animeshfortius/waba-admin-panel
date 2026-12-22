import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";
import { GET as getCatalogItems } from "@/app/api/catalogs/items/route";
import { GET as getCatalogs } from "@/app/api/catalogs/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GRAPH_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() || "v27.0";

function isSuperAdmin(tenant: any): boolean {
  const role = String(tenant?.role || "").toUpperCase();
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

function normalizeRetailerId(raw: unknown): string {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "");
}

function isPublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return (
      host !== "localhost" &&
      host !== "127.0.0.1" &&
      host !== "0.0.0.0" &&
      !host.endsWith(".local")
    );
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

async function readJsonSafe(res: Response): Promise<any> {
  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, products: [], items: [], error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const catalogId = (req.nextUrl.searchParams.get("catalogId") || "").trim();
    const metaCatalogId = (
      req.nextUrl.searchParams.get("metaCatalogId") || ""
    ).trim();
    const filterKey = catalogId || metaCatalogId;

    let res: NextResponse<any> = await getCatalogItems(req);
    let data: any = await readJsonSafe(res);

    if (!res.ok) {
      const fallbackUrl = new URL(req.url);
      fallbackUrl.pathname = "/api/catalogs";
      fallbackUrl.searchParams.set("mode", "products");

      const fallbackReq = new NextRequest(fallbackUrl.toString(), {
        method: "GET",
        headers: new Headers(req.headers),
      });

      const fallbackRes: NextResponse<any> = await getCatalogs(fallbackReq);
      res = fallbackRes;
      data = await readJsonSafe(fallbackRes);
    }

    const rawItems: any[] = Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.products)
      ? data.products
      : Array.isArray(data?.data)
      ? data.data
      : [];

    const filteredItems = filterKey
      ? rawItems.filter((p: any) => {
          const ids = [
            p?.catalogId,
            p?.catalog_id,
            p?.metaCatalogId,
            p?.meta_catalog_id,
          ]
            .map((v) => String(v ?? "").trim())
            .filter(Boolean);
          return ids.includes(filterKey);
        })
      : rawItems;

    const products = filteredItems.map((p: any, idx: number) => ({
      id: String(p?.id || p?._id || idx + 1),
      retailerId: String(
        p?.retailerId ||
          p?.retailer_id ||
          p?.sku ||
          p?.contentId ||
          p?.id ||
          `SKU_${idx + 1}`
      ),
      title: String(p?.title || p?.name || p?.productName || `Item #${idx + 1}`),
      name: String(p?.name || p?.title || p?.productName || `Item #${idx + 1}`),
      price: p?.salePrice ?? p?.price ?? "",
      imageUrl: p?.imageUrl || p?.image_url || p?.image || "",
      metaSyncStatus: p?.metaSyncStatus || "SYNCED",
      metaError: p?.metaError || null,
    }));

    const status =
      typeof res?.status === "number" && res.status >= 200 && res.status < 600
        ? res.status
        : 200;

    return NextResponse.json(
      {
        success: res.ok,
        products,
        items: filteredItems,
        error: res.ok ? undefined : data?.error || "Failed to load products",
      },
      { status }
    );
  } catch (error: any) {
    console.error("GET /api/catalogs/products error:", error);
    return NextResponse.json(
      {
        success: false,
        products: [],
        items: [],
        error: error?.message || "Failed to load catalog products",
      },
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

    const cleanWabaId = String(body.wabaId || "").trim();
    const cleanCatalogId = String(body.catalogId || "").trim();
    const cleanMetaCatalogId = String(body.metaCatalogId || "").trim();
    const cleanSku = normalizeRetailerId(body.retailerId);
    const cleanTitle = String(body.title || body.name || "").trim();
    const cleanDescription = String(body.description || cleanTitle).trim();
    const cleanImageUrl = String(body.imageUrl || "").trim();
    const numericPrice = Number(body.price);
    const numericSalePrice =
      body.salePrice !== undefined && String(body.salePrice).trim() !== ""
        ? Number(body.salePrice)
        : null;
    const cleanCurrency = String(body.currency || "INR").toUpperCase();
    const cleanAvailability = String(body.availability || "in stock").trim();
    const cleanCondition = String(body.condition || "new").trim();
    const cleanVisibility = String(body.visibility || "published").trim();
    const cleanBrand = String(body.brand || "Partner Portal").trim();
    const cleanCategory = String(body.category || "").trim();

    if (
      (!cleanCatalogId && !cleanMetaCatalogId) ||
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
            "catalogId/metaCatalogId, retailerId (SKU), title, valid price, and imageUrl are required.",
        },
        { status: 400 }
      );
    }

    if (!isPublicHttpUrl(cleanImageUrl)) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Catalog requires a publicly reachable http(s) imageUrl.",
        },
        { status: 400 }
      );
    }

    const dbAny = prisma as any;
    const catalog = await dbAny.catalog.findFirst({
      where: {
        ...(isSuperAdmin(tenant) ? {} : ownerWhere),
        ...(cleanCatalogId ? { id: cleanCatalogId } : {}),
        ...(cleanMetaCatalogId ? { metaCatalogId: cleanMetaCatalogId } : {}),
      },
    });

    if (!catalog) {
      return NextResponse.json(
        { success: false, error: "Catalog not found in database." },
        { status: 404 }
      );
    }

    const wabaAccount = await prisma.wabaAccount.findFirst({
      where: {
        wabaId: cleanWabaId || catalog.wabaId,
        ...(isSuperAdmin(tenant) ? {} : ownerWhere),
      },
    });

    const accessToken = String(wabaAccount?.accessToken || "").trim();
    if (!accessToken) {
      return NextResponse.json(
        { success: false, error: "WABA access token not found." },
        { status: 404 }
      );
    }

    const targetMetaCatalogId = cleanMetaCatalogId || String(catalog.metaCatalogId || "");
    const fallbackUrl =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://example.com";
    const rawLink = String(body.link || body.productUrl || "").trim();
    const cleanLink = isPublicHttpUrl(rawLink)
      ? rawLink
      : isPublicHttpUrl(fallbackUrl)
      ? fallbackUrl
      : "https://example.com";

    const itemData: Record<string, any> = {
      name: cleanTitle,
      description: cleanDescription,
      availability: cleanAvailability,
      condition: cleanCondition,
      visibility: cleanVisibility,
      price: `${numericPrice.toFixed(2)} ${cleanCurrency}`,
      url: cleanLink,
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

    const metaRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${targetMetaCatalogId}/items_batch`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          item_type: "PRODUCT_ITEM",
          requests: [
            {
              method: "UPDATE",
              retailer_id: cleanSku,
              data: itemData,
            },
          ],
        }),
        signal: AbortSignal.timeout(20000),
      }
    );

    const metaData = await metaRes.json();
    const ownerUserId = catalog.userId || String(tenant.userId);

    if (!metaRes.ok || metaData?.error) {
      const errMsg = formatMetaError(
        metaData,
        "Meta items_batch rejected the product."
      );

      await dbAny.catalogItem.upsert({
        where: {
          catalogId_retailerId: { catalogId: catalog.id, retailerId: cleanSku },
        },
        update: {
          title: cleanTitle,
          description: cleanDescription,
          price: numericPrice,
          salePrice: numericSalePrice,
          link: cleanLink,
          imageUrl: cleanImageUrl,
          category: cleanCategory || null,
          condition: cleanCondition,
          availability: cleanAvailability,
          visibility: cleanVisibility,
          brand: cleanBrand,
          metaSyncStatus: "FAILED",
          metaError: errMsg,
        },
        create: {
          catalogId: catalog.id,
          userId: ownerUserId,
          retailerId: cleanSku,
          title: cleanTitle,
          description: cleanDescription,
          price: numericPrice,
          salePrice: numericSalePrice,
          link: cleanLink,
          imageUrl: cleanImageUrl,
          category: cleanCategory || null,
          condition: cleanCondition,
          availability: cleanAvailability,
          visibility: cleanVisibility,
          brand: cleanBrand,
          metaSyncStatus: "FAILED",
          metaError: errMsg,
        },
      });

      return NextResponse.json(
        { success: false, error: errMsg, details: metaData },
        { status: 400 }
      );
    }

    const contentId = Array.isArray(metaData?.handles)
      ? String(metaData.handles[0] || "")
      : null;

    const savedItem = await dbAny.catalogItem.upsert({
      where: {
        catalogId_retailerId: { catalogId: catalog.id, retailerId: cleanSku },
      },
      update: {
        title: cleanTitle,
        description: cleanDescription,
        price: numericPrice,
        salePrice: numericSalePrice,
        link: cleanLink,
        imageUrl: cleanImageUrl,
        category: cleanCategory || null,
        condition: cleanCondition,
        availability: cleanAvailability,
        visibility: cleanVisibility,
        brand: cleanBrand,
        contentId,
        metaSyncStatus: "SYNCED",
        metaError: null,
      },
      create: {
        catalogId: catalog.id,
        userId: ownerUserId,
        retailerId: cleanSku,
        title: cleanTitle,
        description: cleanDescription,
        price: numericPrice,
        salePrice: numericSalePrice,
        link: cleanLink,
        imageUrl: cleanImageUrl,
        category: cleanCategory || null,
        condition: cleanCondition,
        availability: cleanAvailability,
        visibility: cleanVisibility,
        brand: cleanBrand,
        contentId,
        metaSyncStatus: "SYNCED",
      },
    });

    return NextResponse.json({
      success: true,
      item: savedItem,
      handles: metaData?.handles || [],
    });
  } catch (error: any) {
    console.error("POST /api/catalogs/products error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to save product" },
      { status: 500 }
    );
  }
}