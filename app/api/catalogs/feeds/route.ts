import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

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

function detectDelimiter(headerLine: string): string {
  if (headerLine.includes("\t")) return "\t";
  if (headerLine.includes(";") && !headerLine.includes(",")) return ";";
  return ",";
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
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

export async function GET(req: NextRequest) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, feeds: [], error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const { searchParams } = new URL(req.url);
    const catalogId = String(searchParams.get("catalogId") || "").trim();
    const wabaId = String(searchParams.get("wabaId") || "").trim();

    const dbAny = prisma as any;
    const where: Record<string, any> = {
      ...(isSuperAdmin(tenant) ? {} : ownerWhere),
      ...(catalogId ? { catalogId } : {}),
      ...(wabaId ? { catalog: { wabaId } } : {}),
    };

    const feeds = await dbAny.catalogDataFeed.findMany({
      where,
      include: {
        catalog: {
          select: {
            id: true,
            name: true,
            metaCatalogId: true,
            wabaId: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ success: true, feeds });
  } catch (error: any) {
    console.error("GET /api/catalogs/feeds error:", error);
    return NextResponse.json(
      { success: false, feeds: [], error: error?.message || "Failed to load feeds" },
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

    const catalogId = String(body.catalogId || "").trim();
    const metaCatalogId = String(body.metaCatalogId || "").trim();
    const fileName = String(body.fileName || "catalog_feed.csv").trim();
    const csvText = String(body.csvText || "").replace(/^\uFEFF/, "").trim();

    if ((!catalogId && !metaCatalogId) || !csvText) {
      return NextResponse.json(
        { success: false, error: "catalogId (or metaCatalogId) and csvText are required." },
        { status: 400 }
      );
    }

    const dbAny = prisma as any;
    const catalog = await dbAny.catalog.findFirst({
      where: {
        ...(isSuperAdmin(tenant) ? {} : ownerWhere),
        ...(catalogId ? { id: catalogId } : {}),
        ...(metaCatalogId ? { metaCatalogId } : {}),
      },
    });

    if (!catalog) {
      return NextResponse.json(
        { success: false, error: "Catalog not found." },
        { status: 404 }
      );
    }

    const wabaAccount = await prisma.wabaAccount.findFirst({
      where: {
        wabaId: catalog.wabaId,
        ...(isSuperAdmin(tenant) ? {} : ownerWhere),
      },
    });

    const accessToken = String(wabaAccount?.accessToken || "").trim();
    const targetMetaCatalogId = String(catalog.metaCatalogId || metaCatalogId || "").trim();

    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return NextResponse.json(
        { success: false, error: "CSV must contain a header row and at least one product row." },
        { status: 400 }
      );
    }

    const delimiter = detectDelimiter(lines[0]);
    const headers = parseDelimitedLine(lines[0], delimiter).map((h) =>
      h.toLowerCase().replace(/[^a-z0-9_]/g, "_")
    );
    const dataLines = lines.slice(1);

    let importedCount = 0;
    let failedCount = 0;
    const errors: string[] = [];
    const batchRequests: any[] = [];
    const parsedRows: Array<{
      retailerId: string;
      title: string;
      description: string;
      price: number;
      salePrice: number | null;
      currency: string;
      imageUrl: string;
      link: string;
      availability: string;
      condition: string;
      brand: string;
      category: string;
    }> = [];

    for (let i = 0; i < dataLines.length; i++) {
      const cols = parseDelimitedLine(dataLines[i], delimiter);
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = cols[idx] ?? "";
      });

      const rawSku = row.id || row.retailer_id || row.sku || `SKU_${i + 1}`;
      const retailerId = normalizeRetailerId(rawSku);
      const title = String(row.title || row.name || "").trim();
      const description = String(row.description || title).trim();
      const cleanPrice = Number(String(row.price || "0").replace(/[^0-9.]/g, "")) || 0;
      const rawSale = String(row.sale_price || row.saleprice || "").replace(/[^0-9.]/g, "");
      const salePrice = rawSale && Number(rawSale) > 0 ? Number(rawSale) : null;
      const currency = String(row.currency || catalog.currency || "INR").toUpperCase();
      const imageUrl = String(row.image_link || row.image_url || row.imageurl || "").trim();
      const link = String(
        row.link || row.url || process.env.NEXT_PUBLIC_APP_URL || "https://example.com"
      ).trim();
      const availability = String(row.availability || "in stock").trim();
      const condition = String(row.condition || "new").trim();
      const brand = String(row.brand || wabaAccount?.displayName || "Partner Portal").trim();
      const category = String(row.google_product_category || row.category || "").trim();

      if (!retailerId || !title || cleanPrice <= 0) {
        failedCount++;
        errors.push(`Row ${i + 2}: invalid id/sku, title, or price`);
        continue;
      }

      parsedRows.push({
        retailerId,
        title,
        description,
        price: cleanPrice,
        salePrice,
        currency,
        imageUrl,
        link: isPublicHttpUrl(link) ? link : "https://example.com",
        availability,
        condition,
        brand,
        category,
      });

      if (targetMetaCatalogId && accessToken && isPublicHttpUrl(imageUrl)) {
        const itemData: Record<string, any> = {
          name: title,
          description,
          availability,
          condition,
          visibility: "published",
          price: `${cleanPrice.toFixed(2)} ${currency}`,
          url: isPublicHttpUrl(link) ? link : "https://example.com",
          image_url: imageUrl,
          brand,
        };
        if (salePrice !== null) {
          itemData.sale_price = `${salePrice.toFixed(2)} ${currency}`;
        }
        if (category) {
          itemData.google_product_category = category;
        }

        batchRequests.push({
          method: "UPDATE",
          retailer_id: retailerId,
          data: itemData,
        });
      }
    }

    // Push in chunks of 50 to Meta items_batch
    let metaSyncStatus = "PENDING";
    let metaErrorMessage: string | null = null;
    const failedSkus = new Map<string, string>();

    if (targetMetaCatalogId && accessToken && batchRequests.length > 0) {
      metaSyncStatus = "SYNCED";
      for (let i = 0; i < batchRequests.length; i += 50) {
        const chunk = batchRequests.slice(i, i + 50);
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
              requests: chunk,
            }),
            signal: AbortSignal.timeout(25000),
          }
        );
        const metaData = await metaRes.json().catch(() => ({}));
        if (!metaRes.ok || metaData?.error) {
          const msg = formatMetaError(metaData, "Meta items_batch feed failed");
          metaErrorMessage = msg;
          metaSyncStatus = "FAILED";
          for (const reqItem of chunk) {
            failedSkus.set(reqItem.retailer_id, msg);
          }
        }
      }
    }

    const ownerUserId = catalog.userId || String(tenant.userId);
    for (const item of parsedRows) {
      const rowMetaError = failedSkus.get(item.retailerId) || null;
      const rowStatus = rowMetaError
        ? "FAILED"
        : targetMetaCatalogId && accessToken && isPublicHttpUrl(item.imageUrl)
        ? metaSyncStatus
        : "PENDING";

      await dbAny.catalogItem.upsert({
        where: {
          catalogId_retailerId: {
            catalogId: catalog.id,
            retailerId: item.retailerId,
          },
        },
        update: {
          title: item.title,
          description: item.description,
          price: item.price,
          salePrice: item.salePrice,
          imageUrl: item.imageUrl || null,
          link: item.link,
          availability: item.availability,
          condition: item.condition,
          brand: item.brand,
          category: item.category || null,
          metaSyncStatus: rowStatus,
          metaError: rowMetaError,
        },
        create: {
          catalogId: catalog.id,
          userId: ownerUserId,
          retailerId: item.retailerId,
          title: item.title,
          description: item.description,
          price: item.price,
          salePrice: item.salePrice,
          imageUrl: item.imageUrl || null,
          link: item.link,
          availability: item.availability,
          condition: item.condition,
          brand: item.brand,
          category: item.category || null,
          metaSyncStatus: rowStatus,
          metaError: rowMetaError,
        },
      });
      importedCount++;
    }

    const feed = await dbAny.catalogDataFeed.create({
      data: {
        catalogId: catalog.id,
        userId: ownerUserId,
        fileName,
        totalRows: dataLines.length,
        importedCount,
        failedCount,
        status:
          failedCount === 0 && !metaErrorMessage
            ? "COMPLETED"
            : importedCount > 0
            ? "PARTIAL"
            : "FAILED",
        errorLog:
          [...errors, ...(metaErrorMessage ? [metaErrorMessage] : [])]
            .slice(0, 25)
            .join("\n") || null,
      },
    });

    return NextResponse.json({
      success: true,
      feed,
      metaSyncStatus,
    });
  } catch (error: any) {
    console.error("POST /api/catalogs/feeds error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to import data feed" },
      { status: 500 }
    );
  }
}