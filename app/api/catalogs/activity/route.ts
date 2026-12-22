import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAuthenticatedUserId,
  getUserOnboardedWabas,
  resolveTargetWabas,
  findOrCreateDbCatalog,
} from "@/lib/catalogAuthChannel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isValidIsoDate(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = await getAuthenticatedUserId(req);
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Logged-in user session not found" },
        { status: 401 }
      );
    }

    const requestedWabaId = String(searchParams.get("wabaId") || "").trim();
    const channelParam = String(searchParams.get("channel") || "").trim();
    const catalogId = String(searchParams.get("catalogId") || "").trim();
    const connectedIdsParam = String(
      searchParams.get("connectedCatalogIds") || ""
    ).trim();
    const fromDate = String(searchParams.get("from") || "").trim();
    const toDate = String(searchParams.get("to") || "").trim();

    const onboardedWabas = await getUserOnboardedWabas(userId);
    const { matched: targetWabas, invalidSelection, activeChannelNumber } =
      resolveTargetWabas(onboardedWabas, requestedWabaId, channelParam);

    if (invalidSelection) {
      return NextResponse.json(
        { success: false, error: "Invalid channel or WABA selection" },
        { status: 403 }
      );
    }

    const orderedAtFilter: { gte?: Date; lte?: Date } = {};
    if (fromDate && isValidIsoDate(fromDate)) {
      orderedAtFilter.gte = new Date(`${fromDate}T00:00:00.000Z`);
    }
    if (toDate && isValidIsoDate(toDate)) {
      orderedAtFilter.lte = new Date(`${toDate}T23:59:59.999Z`);
    }

    const connectedList = connectedIdsParam
      ? connectedIdsParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    if (connectedIdsParam && connectedList.length === 0) {
      return NextResponse.json({
        success: true,
        activeChannelNumber,
        summary: {
          totalOrders: 0,
          totalRevenue: 0,
          totalItems: 0,
          totalItemsSold: 0,
          uniqueBuyers: 0,
          avgOrderValue: 0,
        },
        revenueOverTime: [],
        revenueByCatalog: [],
        recentOrders: [],
      });
    }

    const dbAny = prisma as any;

    // Resolve accessible DB catalog IDs for this user
    const catalogWhere: any = { userId };
    if (catalogId) {
      catalogWhere.OR = [{ id: catalogId }, { metaCatalogId: catalogId }];
    } else if (connectedList.length > 0) {
      catalogWhere.OR = [
        { id: { in: connectedList } },
        { metaCatalogId: { in: connectedList } },
      ];
    } else if (targetWabas.length > 0) {
      catalogWhere.wabaId = { in: targetWabas.map((w) => w.wabaId) };
      catalogWhere.isConnected = true;
    } else {
      catalogWhere.isConnected = true;
    }

    const scopedCatalogs: Array<{
      id: string;
      name: string;
      metaCatalogId: string | null;
      channelNumber: number;
    }> = await dbAny.catalog.findMany({
      where: catalogWhere,
      select: {
        id: true,
        name: true,
        metaCatalogId: true,
        channelNumber: true,
      },
    });

    const scopedCatalogIds = scopedCatalogs.map((c) => c.id);

    if (scopedCatalogIds.length === 0 && (catalogId || connectedList.length > 0)) {
      return NextResponse.json({
        success: true,
        activeChannelNumber,
        summary: {
          totalOrders: 0,
          totalRevenue: 0,
          totalItems: 0,
          totalItemsSold: 0,
          uniqueBuyers: 0,
          avgOrderValue: 0,
        },
        revenueOverTime: [],
        revenueByCatalog: [],
        recentOrders: [],
      });
    }

    const ordersWhere: any = {
      userId,
      ...(channelParam ? { channelNumber: activeChannelNumber } : {}),
      ...(scopedCatalogIds.length > 0
        ? { catalogId: { in: scopedCatalogIds } }
        : {}),
      ...(Object.keys(orderedAtFilter).length
        ? { orderedAt: orderedAtFilter }
        : {}),
    };

    const [orders, totalItems] = await Promise.all([
      dbAny.catalogOrder.findMany({
        where: ordersWhere,
        include: {
          catalog: {
            select: {
              id: true,
              name: true,
              metaCatalogId: true,
              channelNumber: true,
            },
          },
        },
        orderBy: { orderedAt: "asc" },
        take: 1000,
      }),
      dbAny.catalogItem.count({
        where: {
          userId,
          ...(scopedCatalogIds.length > 0
            ? { catalogId: { in: scopedCatalogIds } }
            : {}),
        },
      }),
    ]);

    const totalOrders = orders.length;
    const totalRevenue = orders.reduce(
      (sum: number, o: any) => sum + Number(o.totalAmount || 0),
      0
    );
    const totalItemsSold = orders.reduce(
      (sum: number, o: any) => sum + Number(o.itemsCount || 1),
      0
    );
    const uniqueBuyers = new Set(
      orders.map((o: any) => String(o.buyerPhone || "").trim()).filter(Boolean)
    ).size;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    const byDateMap = new Map<
      string,
      { date: string; revenue: number; orders: number }
    >();
    const byCatalogMap = new Map<
      string,
      {
        catalogId: string;
        catalogName: string;
        channelNumber: number;
        revenue: number;
        orders: number;
      }
    >();

    for (const ord of orders) {
      const dayKey = new Date(ord.orderedAt).toISOString().slice(0, 10);
      const dayEntry = byDateMap.get(dayKey) || {
        date: dayKey,
        revenue: 0,
        orders: 0,
      };
      dayEntry.revenue += Number(ord.totalAmount || 0);
      dayEntry.orders += 1;
      byDateMap.set(dayKey, dayEntry);

      const catKey = String(ord.catalogId);
      const catEntry = byCatalogMap.get(catKey) || {
        catalogId: catKey,
        catalogName: String(ord.catalog?.name || "Catalog"),
        channelNumber: Number(
          ord.catalog?.channelNumber || ord.channelNumber || 1
        ),
        revenue: 0,
        orders: 0,
      };
      catEntry.revenue += Number(ord.totalAmount || 0);
      catEntry.orders += 1;
      byCatalogMap.set(catKey, catEntry);
    }

    return NextResponse.json({
      success: true,
      activeChannelNumber,
      summary: {
        totalOrders,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalItems,
        totalItemsSold,
        uniqueBuyers,
        avgOrderValue: Number(avgOrderValue.toFixed(2)),
      },
      revenueOverTime: Array.from(byDateMap.values()),
      revenueByCatalog: Array.from(byCatalogMap.values()),
      recentOrders: orders.slice(-25).reverse(),
    });
  } catch (error) {
    console.error("GET /api/catalogs/activity error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load catalog activity" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId(req);
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Logged-in user session not found" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const requestedWabaId = String(body?.wabaId || "").trim();
    const channelParam = String(
      body?.channelNumber ?? body?.channel ?? ""
    ).trim();
    const targetCatalogId = String(body?.catalogId || "").trim();
    const buyerPhone = String(body?.buyerPhone || "").trim();

    if (!targetCatalogId || !buyerPhone) {
      return NextResponse.json(
        {
          success: false,
          error: "catalogId and buyerPhone are required to record an order",
        },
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

    const dbAny = prisma as any;
    const dbCatalog = await findOrCreateDbCatalog({
      userId,
      waba: matchedWaba,
      targetCatalogId,
      catalogName: body?.catalogName,
      currency: String(body?.currency || "INR"),
      hasToken: Boolean(matchedWaba.accessToken),
    });

    const orderMessageId = String(body?.orderMessageId || "").trim() || null;
    const orderData = {
      catalogId: dbCatalog.id,
      userId,
      channelNumber: matchedWaba.channelNumber,
      phoneNumberId: matchedWaba.phoneNumberId || null,
      orderMessageId,
      itemsJson: Array.isArray(body?.items) ? body.items : body?.itemsJson ?? null,
      buyerPhone,
      buyerName: String(body?.buyerName || "").trim() || null,
      itemsCount: Math.max(1, Number(body?.itemsCount || 1)),
      totalAmount: Math.max(0, Number(body?.totalAmount || 0)),
      currency: String(body?.currency || dbCatalog?.currency || "INR")
        .trim()
        .toUpperCase(),
      status: String(body?.status || "RECEIVED").trim().toUpperCase(),
      notes: String(body?.notes || "").trim() || null,
      orderedAt: body?.orderedAt ? new Date(body.orderedAt) : new Date(),
    };

    const order = orderMessageId
      ? await dbAny.catalogOrder.upsert({
          where: { orderMessageId },
          update: {},
          create: orderData,
        })
      : await dbAny.catalogOrder.create({ data: orderData });

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("POST /api/catalogs/activity error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to record catalog order" },
      { status: 500 }
    );
  }
}