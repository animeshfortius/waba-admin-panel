import { prisma } from "@/lib/prisma";

function parseDateBoundary(value: string, endOfDay: boolean): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const candidate = isoDateOnly
    ? new Date(`${trimmed}${endOfDay ? "T23:59:59.999Z" : "T00:00:00.000Z"}`)
    : new Date(trimmed);

  return Number.isNaN(candidate.getTime()) ? null : candidate;
}

export async function getCatalogActivityReport(params: {
  userId: string;
  channelNumber?: number;
  catalogId?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
}) {
  const orderedAtFilter: { gte?: Date; lte?: Date } = {};

  if (params.fromDate) {
    const start = parseDateBoundary(params.fromDate, false);
    if (start) orderedAtFilter.gte = start;
  }
  if (params.toDate) {
    const end = parseDateBoundary(params.toDate, true);
    if (end) orderedAtFilter.lte = end;
  }

  const orderWhere = {
    userId: params.userId,
    ...(params.channelNumber ? { channelNumber: params.channelNumber } : {}),
    ...(params.catalogId ? { catalogId: params.catalogId } : {}),
    ...(Object.keys(orderedAtFilter).length ? { orderedAt: orderedAtFilter } : {}),
  };

  const itemWhere = {
    userId: params.userId,
    ...(params.catalogId ? { catalogId: params.catalogId } : {}),
    ...(params.channelNumber
      ? { catalog: { channelNumber: params.channelNumber } }
      : {}),
  };

  const [orders, totalItemsCount] = await Promise.all([
    prisma.catalogOrder.findMany({
      where: orderWhere,
      include: {
        catalog: {
          select: {
            id: true,
            name: true,
            channelNumber: true,
          },
        },
      },
      orderBy: { orderedAt: "asc" },
    }),
    prisma.catalogItem.count({ where: itemWhere }),
  ]);

  const totalOrders = orders.length;
  let totalRevenue = 0;
  let totalItemsSold = 0;
  const uniqueBuyersSet = new Set<string>();

  const revenueByDateMap = new Map<
    string,
    { date: string; revenue: number; orders: number }
  >();
  const revenueByCatalogMap = new Map<
    string,
    {
      catalogId: string;
      catalogName: string;
      channelNumber: number;
      revenue: number;
      orders: number;
    }
  >();

  for (const order of orders) {
    const amount = Number(order.totalAmount ?? 0) || 0;
    const itemsCount = Number(order.itemsCount ?? 0) || 0;

    totalRevenue += amount;
    totalItemsSold += itemsCount;

    const buyerPhone = String(order.buyerPhone ?? "").trim();
    if (buyerPhone) uniqueBuyersSet.add(buyerPhone);

    const orderedAt =
      order.orderedAt instanceof Date
        ? order.orderedAt
        : new Date(order.orderedAt);
    const dayKey = Number.isNaN(orderedAt.getTime())
      ? "unknown"
      : orderedAt.toISOString().slice(0, 10);

    const dayEntry = revenueByDateMap.get(dayKey) ?? {
      date: dayKey,
      revenue: 0,
      orders: 0,
    };
    dayEntry.revenue += amount;
    dayEntry.orders += 1;
    revenueByDateMap.set(dayKey, dayEntry);

    const catalogKey = order.catalogId || order.catalog?.id || "unassigned";
    const catEntry = revenueByCatalogMap.get(catalogKey) ?? {
      catalogId: catalogKey,
      catalogName: order.catalog?.name || "Catalog",
      channelNumber: order.catalog?.channelNumber ?? order.channelNumber ?? 0,
      revenue: 0,
      orders: 0,
    };
    catEntry.revenue += amount;
    catEntry.orders += 1;
    revenueByCatalogMap.set(catalogKey, catEntry);
  }

  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const revenueOverTime = Array.from(revenueByDateMap.values()).map((row) => ({
    ...row,
    revenue: Number(row.revenue.toFixed(2)),
  }));

  const revenueByCatalog = Array.from(revenueByCatalogMap.values()).map(
    (row) => ({
      ...row,
      revenue: Number(row.revenue.toFixed(2)),
    })
  );

  return {
    summary: {
      totalOrders,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalItems: totalItemsCount,
      totalItemsSold,
      uniqueBuyers: uniqueBuyersSet.size,
      avgOrderValue: Number(avgOrderValue.toFixed(2)),
    },
    revenueOverTime,
    revenueByCatalog,
    recentOrders: orders.slice(-25).reverse(),
  };
}