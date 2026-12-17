import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAuthenticatedUserId,
  getUserOnboardedWabas,
  resolveTargetWabas,
  findOrCreateDbCatalog,
  pushBatchToMetaCatalog,
} from "@/lib/catalogAuthChannel";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = await getAuthenticatedUserId(req);
    if (!userId) {
      return NextResponse.json(
        { success: false, items: [], error: "Logged-in user session not found" },
        { status: 401 }
      );
    }

    const requestedWabaId = String(searchParams.get("wabaId") || "").trim();
    const channelParam = String(searchParams.get("channel") || "").trim();
    const catalogId = String(searchParams.get("catalogId") || "").trim();
    const search = String(searchParams.get("q") || "").trim().toLowerCase();

    const onboardedWabas = await getUserOnboardedWabas(userId);
    const { matched: targetWabas, invalidSelection } = resolveTargetWabas(
      onboardedWabas,
      requestedWabaId,
      channelParam
    );

    if (invalidSelection) {
      return NextResponse.json(
        { success: false, items: [], error: "Invalid channel or WABA selection" },
        { status: 403 }
      );
    }

    const dbAny = prisma as any;
    const items = await dbAny.catalogItem.findMany({
      where: {
        userId,
        ...(catalogId
          ? {
              OR: [{ catalogId }, { catalog: { metaCatalogId: catalogId } }],
            }
          : targetWabas.length > 0
          ? {
              catalog: {
                wabaId: { in: targetWabas.map((w) => w.wabaId) },
              },
            }
          : {}),
      },
      include: {
        catalog: {
          select: {
            id: true,
            name: true,
            metaCatalogId: true,
            channelNumber: true,
            wabaId: true,
            currency: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const filtered = search
      ? items.filter(
          (item: any) =>
            String(item.title || "").toLowerCase().includes(search) ||
            String(item.retailerId || "").toLowerCase().includes(search) ||
            String(item.category || "").toLowerCase().includes(search) ||
            String(item.brand || "").toLowerCase().includes(search)
        )
      : items;

    return NextResponse.json({
      success: true,
      items: filtered,
    });
  } catch (error) {
    console.error("GET /api/catalogs/items error:", error);
    return NextResponse.json(
      { success: false, items: [], error: "Failed to fetch catalog items" },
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
    const rawItems = Array.isArray(body?.items)
      ? body.items
      : body?.item
      ? [body.item]
      : [];

    if (!targetCatalogId) {
      return NextResponse.json(
        { success: false, error: "Please select a catalog" },
        { status: 400 }
      );
    }

    if (rawItems.length === 0) {
      return NextResponse.json(
        { success: false, error: "At least one catalog item is required" },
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
      currency: rawItems[0]?.currency || "INR",
      hasToken: Boolean(token),
    });

    const metaCatalogIdToSync = String(
      dbCatalog?.metaCatalogId || targetCatalogId
    ).trim();

    const metaRequests = rawItems.map((item: any, idx: number) => {
      const retailerId = String(
        item.retailerId || item.contentId || `SKU_${Date.now()}_${idx + 1}`
      ).trim();
      const priceNum = Number(item.price ?? 0);
      const salePriceNum =
        item.salePrice !== undefined &&
        item.salePrice !== null &&
        String(item.salePrice).trim() !== ""
          ? Number(item.salePrice)
          : null;
      const effectivePrice =
        salePriceNum !== null && !Number.isNaN(salePriceNum) && salePriceNum > 0
          ? salePriceNum
          : Number.isNaN(priceNum)
          ? 0
          : priceNum;
      const currency = String(
        item.currency || dbCatalog?.currency || "INR"
      ).trim();
      const statusLower = String(item.status || "active").toLowerCase();
      const visibilityLower = String(item.visibility || "").toLowerCase();
      const isHidden = statusLower === "hidden" || visibilityLower === "hidden";

      const rawCat = String(
        item.category ||
          item.fbProductCategory ||
          item.googleProductCategory ||
          ""
      ).trim();
      const validMetaCat =
        rawCat &&
        rawCat.toLowerCase() !== "other" &&
        rawCat.toLowerCase() !== "none"
          ? rawCat
          : undefined;

      if (statusLower === "archived") {
        return {
          method: "DELETE",
          retailer_id: retailerId,
        };
      }

      return {
        method: "UPDATE",
        retailer_id: retailerId,
        data: {
          name: String(item.title || `Item ${idx + 1}`).trim(),
          description: String(item.description || "").trim(),
          url: String(item.link || "").trim() || undefined,
          image_url: String(item.imageUrl || "").trim() || undefined,
          price: `${Math.round(effectivePrice * 100)} ${currency}`,
          availability:
            item.availability === "out_of_stock" ||
            item.availability === "out of stock"
              ? "out of stock"
              : "in stock",
          visibility: isHidden ? "hidden" : "published",
          condition: String(item.condition || "new").toLowerCase(),
          brand: String(item.brand || "").trim() || undefined,
          fb_product_category: validMetaCat,
          google_product_category: validMetaCat,
          color: String(item.color || "").trim() || undefined,
          gender: String(item.gender || "").trim() || undefined,
          material: String(item.material || "").trim() || undefined,
          pattern: String(item.pattern || "").trim() || undefined,
          size: String(item.size || "").trim() || undefined,
        },
      };
    });

    let syncedToMeta = false;
    let metaErrorMessage = "";

    if (token && metaCatalogIdToSync) {
      const batchRes = await pushBatchToMetaCatalog({
        metaCatalogId: metaCatalogIdToSync,
        accessToken: token,
        requests: metaRequests,
      });
      syncedToMeta = batchRes.ok;
      metaErrorMessage = batchRes.errorMessage;
    }

    const savedRecords = [];
    for (let idx = 0; idx < rawItems.length; idx++) {
      const item = rawItems[idx];
      const reqItem = metaRequests[idx];
      const title = String(item.title || "").trim();
      if (!title) {
        return NextResponse.json(
          { success: false, error: `Item ${idx + 1}: Title is required` },
          { status: 400 }
        );
      }

      const priceNum = Number(item.price ?? 0);
      const salePriceNum =
        item.salePrice !== undefined &&
        item.salePrice !== null &&
        String(item.salePrice).trim() !== ""
          ? Number(item.salePrice)
          : null;

      const statusLower = String(item.status || "active").toLowerCase();
      const visibilityLower = String(item.visibility || "").toLowerCase();
      const isHidden = statusLower === "hidden" || visibilityLower === "hidden";

      const categoryVal =
        String(
          item.category ||
            item.fbProductCategory ||
            item.googleProductCategory ||
            ""
        ).trim() || null;

      const fieldsPayload = {
        title,
        description: String(item.description || "").trim() || null,
        link: String(item.link || "").trim() || null,
        imageUrl: String(item.imageUrl || "").trim() || null,
        price: Number.isNaN(priceNum) ? 0 : priceNum,
        salePrice:
          salePriceNum !== null && !Number.isNaN(salePriceNum)
            ? salePriceNum
            : null,
        category: categoryVal,
        condition: String(item.condition || "new").toLowerCase(),
        availability:
          item.availability === "out_of_stock" ||
          item.availability === "out of stock"
            ? "out of stock"
            : "in stock",
        status: isHidden ? "hidden" : statusLower,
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

      const upserted = await dbAny.catalogItem.upsert({
        where: {
          catalogId_retailerId: {
            catalogId: dbCatalog.id,
            retailerId: reqItem.retailer_id,
          },
        },
        update: fieldsPayload,
        create: {
          catalogId: dbCatalog.id,
          userId,
          retailerId: reqItem.retailer_id,
          ...fieldsPayload,
        },
      });
      savedRecords.push(upserted);
    }

    if (token && metaErrorMessage) {
      return NextResponse.json(
        {
          success: false,
          savedCount: savedRecords.length,
          items: savedRecords,
          error: metaErrorMessage,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      syncedToMeta,
      count: savedRecords.length,
      channelNumber: matchedWaba.channelNumber,
      items: savedRecords,
    });
  } catch (error) {
    console.error("POST /api/catalogs/items error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save catalog items" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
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

    const itemId = String(body?.id || "").trim();
    if (!itemId) {
      return NextResponse.json(
        { success: false, error: "Item id is required" },
        { status: 400 }
      );
    }

    const dbAny = prisma as any;
    const existing = await dbAny.catalogItem.findFirst({
      where: { id: itemId, userId },
      include: { catalog: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Catalog item not found" },
        { status: 404 }
      );
    }

    const nextStatus =
      body.status !== undefined
        ? String(body.status).toLowerCase()
        : existing.status;
    const nextVisibility =
      body.visibility !== undefined
        ? String(body.visibility).toLowerCase()
        : nextStatus === "hidden"
        ? "hidden"
        : "published";

    const updated = await dbAny.catalogItem.update({
      where: { id: itemId },
      data: {
        ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
        ...(body.description !== undefined
          ? { description: String(body.description).trim() || null }
          : {}),
        ...(body.price !== undefined ? { price: Number(body.price) || 0 } : {}),
        ...(body.salePrice !== undefined
          ? {
              salePrice:
                body.salePrice === null || body.salePrice === ""
                  ? null
                  : Number(body.salePrice),
            }
          : {}),
        ...(body.category !== undefined
          ? { category: String(body.category).trim() || null }
          : {}),
        ...(body.availability !== undefined
          ? { availability: String(body.availability) }
          : {}),
        ...(body.status !== undefined || body.visibility !== undefined
          ? {
              status: nextVisibility === "hidden" ? "hidden" : nextStatus,
              visibility: nextVisibility,
            }
          : {}),
        ...(body.brand !== undefined
          ? { brand: String(body.brand).trim() || null }
          : {}),
        ...(body.color !== undefined
          ? { color: String(body.color).trim() || null }
          : {}),
        ...(body.size !== undefined
          ? { size: String(body.size).trim() || null }
          : {}),
      },
    });

    const onboardedWabas = await getUserOnboardedWabas(userId);
    const matchedWaba =
      onboardedWabas.find((w) => w.wabaId === existing.catalog?.wabaId) ||
      onboardedWabas[0];
    const token = String(
      matchedWaba?.accessToken || process.env.META_SYSTEM_USER_TOKEN || ""
    ).trim();
    const metaCatalogId = String(existing.catalog?.metaCatalogId || "").trim();

    if (token && metaCatalogId) {
      const currency = String(existing.catalog?.currency || "INR");
      const batchReq =
        String(updated.status).toLowerCase() === "archived"
          ? [
              {
                method: "DELETE",
                retailer_id: updated.retailerId,
              },
            ]
          : [
              {
                method: "UPDATE",
                retailer_id: updated.retailerId,
                data: {
                  name: updated.title,
                  description: updated.description || "",
                  url: updated.link || undefined,
                  image_url: updated.imageUrl || undefined,
                  price: `${Math.round(
                    Number(updated.salePrice ?? updated.price) * 100
                  )} ${currency}`,
                  availability: updated.availability,
                  visibility:
                    String(updated.visibility || updated.status).toLowerCase() ===
                    "hidden"
                      ? "hidden"
                      : "published",
                  condition: updated.condition,
                },
              },
            ];

      await pushBatchToMetaCatalog({
        metaCatalogId,
        accessToken: token,
        requests: batchReq,
      });
    }

    return NextResponse.json({ success: true, item: updated });
  } catch (error) {
    console.error("PATCH /api/catalogs/items error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update catalog item" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const userId =
      String(body?.userId || "").trim() || (await getAuthenticatedUserId(req));

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Logged-in user session not found" },
        { status: 401 }
      );
    }

    const itemId = String(body?.id || searchParams.get("id") || "").trim();
    if (!itemId) {
      return NextResponse.json(
        { success: false, error: "Item id is required" },
        { status: 400 }
      );
    }

    const dbAny = prisma as any;
    const existing = await dbAny.catalogItem.findFirst({
      where: { id: itemId, userId },
      include: { catalog: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Catalog item not found" },
        { status: 404 }
      );
    }

    await dbAny.catalogItem.delete({ where: { id: itemId } });

    const onboardedWabas = await getUserOnboardedWabas(userId);
    const matchedWaba =
      onboardedWabas.find((w) => w.wabaId === existing.catalog?.wabaId) ||
      onboardedWabas[0];
    const token = String(
      matchedWaba?.accessToken || process.env.META_SYSTEM_USER_TOKEN || ""
    ).trim();
    const metaCatalogId = String(existing.catalog?.metaCatalogId || "").trim();

    if (token && metaCatalogId && existing.retailerId) {
      await pushBatchToMetaCatalog({
        metaCatalogId,
        accessToken: token,
        requests: [
          {
            method: "DELETE",
            retailer_id: existing.retailerId,
          },
        ],
      });
    }

    return NextResponse.json({ success: true, deletedId: itemId });
  } catch (error) {
    console.error("DELETE /api/catalogs/items error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete catalog item" },
      { status: 500 }
    );
  }
}