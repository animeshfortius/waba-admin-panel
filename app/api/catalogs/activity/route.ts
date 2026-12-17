import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAuthenticatedUserId,
  getUserOnboardedWabas,
  resolveTargetWabas,
  findOrCreateDbCatalog,
} from "@/lib/catalogAuthChannel";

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
    if (fromDate) {
      orderedAtFilter.gte = new Date(`${fromDate}T00:00:00.000Z`);
    }
    if (toDate) {
      orderedAtFilter.lte = new Date(`${toDate}T23:59:59.999Z`);
    }

    const dbAny = prisma as any;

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

    const catalogScopeWhere: any = catalogId
      ? {
          OR: [{ catalogId }, { catalog: { metaCatalogId: catalogId } }],
        }
      : connectedList.length > 0
      ? {
          OR: [
            { catalogId: { in: connectedList } },
            { catalog: { metaCatalogId: { in: connectedList } } },
          ],
        }
      : targetWabas.length > 0
      ? {
          catalog: {
            wabaId: { in: targetWabas.map((w) => w.wabaId) },
            isConnected: true,
          },
        }
      : {
          catalog: { isConnected: true },
        };

    const orders = await dbAny.catalogOrder.findMany({
      where: {
        userId,
        ...(channelParam ? { channelNumber: activeChannelNumber } : {}),
        ...catalogScopeWhere,
        ...(Object.keys(orderedAtFilter).length
          ? { orderedAt: orderedAtFilter }
          : {}),
      },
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
    });

    const totalItems = await dbAny.catalogItem.count({
      where: {
        userId,
        ...catalogScopeWhere,
      },
    });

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

    const order = await dbAny.catalogOrder.create({
      data: {
        catalogId: dbCatalog.id,
        userId,
        channelNumber: matchedWaba.channelNumber,
        buyerPhone,
        buyerName: String(body?.buyerName || "").trim() || null,
        itemsCount: Math.max(1, Number(body?.itemsCount || 1)),
        totalAmount: Math.max(0, Number(body?.totalAmount || 0)),
        currency: String(body?.currency || dbCatalog?.currency || "INR").trim(),
        orderedAt: body?.orderedAt ? new Date(body.orderedAt) : new Date(),
      },
    });

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("POST /api/catalogs/activity error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to record catalog order" },
      { status: 500 }
    );
  }
}