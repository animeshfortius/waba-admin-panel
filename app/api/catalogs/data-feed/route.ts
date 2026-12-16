import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAuthenticatedUserId,
  getUserOnboardedWabas,
  resolveTargetWabas,
  findOrCreateDbCatalog,
  pushBatchToMetaCatalog,
} from "@/lib/catalogAuthChannel";

function splitCsvOrTsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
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

export async function GET(req: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId(req);
    if (!userId) {
      return NextResponse.json(
        { success: false, feeds: [], error: "Logged-in user session not found" },
        { status: 401 }
      );
    }

    const catalogId = String(
      req.nextUrl.searchParams.get("catalogId") || ""
    ).trim();

    const dbAny = prisma as any;
    const feeds = await dbAny.catalogDataFeed.findMany({
      where: {
        userId,
        ...(catalogId
          ? {
              OR: [{ catalogId }, { catalog: { metaCatalogId: catalogId } }],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, feeds });
  } catch (error) {
    console.error("GET /api/catalogs/data-feed error:", error);
    return NextResponse.json(
      { success: false, feeds: [], error: "Failed to load data feeds" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const bodyUserId = String(body?.userId || "").trim();
    const userId = bodyUserId || (await getAuthenticatedUserId(req));

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Logged-in user session not found" },
        { status: 401 }
      );
    }

    const requestedWabaId = String(body?.wabaId || "").trim();
    const channelParam = String(
      body?.channelNumber ?? body?.channel ?? ""
    ).trim();
    const targetCatalogId = String(body?.catalogId || "").trim();
    const fileName = String(body?.fileName || "catalog-feed.csv").trim();
    const rawContent = String(body?.csvContent || body?.content || "");

    if (!targetCatalogId) {
      return NextResponse.json(
        { success: false, error: "Please select a catalog" },
        { status: 400 }
      );
    }

    const onboardedWabas = await getUserOnboardedWabas(userId);
    const { matched: targetWabas, invalidSelection } = resolveTargetWabas(
      onboardedWabas,
      requestedWabaId,
      channelParam
    );
    const matchedWaba = targetWabas[0];

    if (!matchedWaba || invalidSelection) {
      return NextResponse.json(
        {
          success: false,
          error: "Selected channel/WABA is not valid for logged-in user",
        },
        { status: 403 }
      );
    }

    const token = String(
      matchedWaba.accessToken || process.env.META_SYSTEM_USER_TOKEN || ""
    ).trim();

    const dbAny = prisma as any;
    const dbCatalog = await findOrCreateDbCatalog({
      userId,
      waba: matchedWaba,
      targetCatalogId,
      catalogName: body?.catalogName,
      currency: String(body?.currency || "INR"),
      hasToken: Boolean(token),
    });

    const lines = rawContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Data file must contain a header row and at least one product row",
        },
        { status: 400 }
      );
    }

    const delimiter = lines[0].includes("\t") ? "\t" : ",";
    const headers = splitCsvOrTsvLine(lines[0], delimiter).map((h) =>
      h.toLowerCase().replace(/\s+/g, "_")
    );

    const dataLines = lines.slice(1);
    let importedCount = 0;
    let failedCount = 0;
    const errors: string[] = [];
    const batchRequests: Array<Record<string, unknown>> = [];

    for (let i = 0; i < dataLines.length; i++) {
      const rowNum = i + 2;
      const cols = splitCsvOrTsvLine(dataLines[i], delimiter);
      const rowMap: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowMap[h] = cols[idx] ?? "";
      });

      const title = String(rowMap.title || rowMap.name || "").trim();
      if (!title) {
        failedCount++;
        errors.push(`Row ${rowNum}: Missing title/name`);
        continue;
      }

      const rawPrice = String(rowMap.price || "0").replace(/[^0-9.]/g, "");
      const priceNum = Number(rawPrice);
      if (Number.isNaN(priceNum) || priceNum < 0) {
        failedCount++;
        errors.push(`Row ${rowNum}: Invalid price "${rowMap.price}"`);
        continue;
      }

      const rawSale = String(
        rowMap.sale_price || rowMap.saleprice || ""
      ).replace(/[^0-9.]/g, "");
      const salePriceNum =
        rawSale !== "" && !Number.isNaN(Number(rawSale))
          ? Number(rawSale)
          : null;

      const retailerId = String(
        rowMap.id ||
          rowMap.retailer_id ||
          rowMap.content_id ||
          rowMap.sku ||
          `FEED_${Date.now()}_${i + 1}`
      ).trim();

      const currency = String(
        rowMap.currency || dbCatalog?.currency || "INR"
      ).trim();
      const availability =
        String(rowMap.availability || "in stock")
          .toLowerCase()
          .includes("out")
          ? "out of stock"
          : "in stock";

      await dbAny.catalogItem.upsert({
        where: {
          catalogId_retailerId: {
            catalogId: dbCatalog.id,
            retailerId,
          },
        },
        update: {
          title,
          description:
            String(rowMap.description || "").trim() || null,
          link:
            String(rowMap.link || rowMap.url || "").trim() || null,
          imageUrl:
            String(
              rowMap.image_link || rowMap.image_url || rowMap.media || ""
            ).trim() || null,
          price: priceNum,
          salePrice: salePriceNum,
          condition: String(rowMap.condition || "new").toLowerCase(),
          availability,
          status: String(rowMap.status || "active").toLowerCase(),
          brand: String(rowMap.brand || "").trim() || null,
          contentId: String(rowMap.content_id || retailerId).trim() || null,
          color: String(rowMap.color || "").trim() || null,
          gender: String(rowMap.gender || "").trim() || null,
          material: String(rowMap.material || "").trim() || null,
          pattern: String(rowMap.pattern || "").trim() || null,
          size: String(rowMap.size || "").trim() || null,
        },
        create: {
          catalogId: dbCatalog.id,
          userId,
          retailerId,
          title,
          description:
            String(rowMap.description || "").trim() || null,
          link:
            String(rowMap.link || rowMap.url || "").trim() || null,
          imageUrl:
            String(
              rowMap.image_link || rowMap.image_url || rowMap.media || ""
            ).trim() || null,
          price: priceNum,
          salePrice: salePriceNum,
          condition: String(rowMap.condition || "new").toLowerCase(),
          availability,
          status: String(rowMap.status || "active").toLowerCase(),
          brand: String(rowMap.brand || "").trim() || null,
          contentId: String(rowMap.content_id || retailerId).trim() || null,
          color: String(rowMap.color || "").trim() || null,
          gender: String(rowMap.gender || "").trim() || null,
          material: String(rowMap.material || "").trim() || null,
          pattern: String(rowMap.pattern || "").trim() || null,
          size: String(rowMap.size || "").trim() || null,
        },
      });

      batchRequests.push({
        method: "UPDATE",
        retailer_id: retailerId,
        data: {
          name: title,
          description: String(rowMap.description || "").trim(),
          url: String(rowMap.link || rowMap.url || "").trim() || undefined,
          image_url:
            String(
              rowMap.image_link || rowMap.image_url || rowMap.media || ""
            ).trim() || undefined,
          price: `${Math.round(
            (salePriceNum && salePriceNum > 0 ? salePriceNum : priceNum) * 100
          )} ${currency}`,
          availability,
          condition: String(rowMap.condition || "new").toLowerCase(),
          brand: String(rowMap.brand || "").trim() || undefined,
          color: String(rowMap.color || "").trim() || undefined,
          gender: String(rowMap.gender || "").trim() || undefined,
          material: String(rowMap.material || "").trim() || undefined,
          pattern: String(rowMap.pattern || "").trim() || undefined,
          size: String(rowMap.size || "").trim() || undefined,
        },
      });

      importedCount++;
    }

    const metaCatalogIdToSync = String(
      dbCatalog?.metaCatalogId || targetCatalogId
    ).trim();

    if (token && metaCatalogIdToSync && batchRequests.length > 0) {
      const metaRes = await pushBatchToMetaCatalog({
        metaCatalogId: metaCatalogIdToSync,
        accessToken: token,
        requests: batchRequests,
      });
      if (!metaRes.ok && metaRes.errorMessage) {
        errors.push(`Meta Sync: ${metaRes.errorMessage}`);
      }
    }

    const feedRecord = await dbAny.catalogDataFeed.create({
      data: {
        catalogId: dbCatalog.id,
        userId,
        fileName,
        totalRows: dataLines.length,
        importedCount,
        failedCount,
        status:
          failedCount === 0
            ? "COMPLETED"
            : importedCount > 0
            ? "PARTIAL"
            : "FAILED",
        errorLog: errors.length > 0 ? errors.join(" | ") : null,
      },
    });

    return NextResponse.json({
      success: true,
      feed: feedRecord,
      channelNumber: matchedWaba.channelNumber,
    });
  } catch (error) {
    console.error("POST /api/catalogs/data-feed error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process catalog data feed" },
      { status: 500 }
    );
  }
}