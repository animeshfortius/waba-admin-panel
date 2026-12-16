import { prisma } from "@/lib/prisma";

export async function getCatalogActivityReport(params: {
  userId: string;
  channelNumber?: number;
  catalogId?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
}) {
  const orderedAtFilter: { gte?: Date; lte?: Date } = {};
  if (params.fromDate) {
    orderedAtFilter.gte = new Date(`${params.fromDate}T00:00:00.000Z`);
  }
  if (params.toDate) {
    orderedAtFilter.lte = new Date(`${params.toDate}T23:59:59.999Z`);
  }

  const orders = await prisma.catalogOrder.findMany({
    where: {
      userId: params.userId,
      ...(params.channelNumber ? { channelNumber: params.channelNumber } : {}),
      ...(params.catalogId ? { catalogId: params.catalogId } : {}),
      ...(Object.keys(orderedAtFilter).length ? { orderedAt: orderedAtFilter } : {}),
    },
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
  });

  const totalItemsCount = await prisma.catalogItem.count({
    where: {
      userId: params.userId,
      ...(params.catalogId ? { catalogId: params.catalogId } : {}),
      ...(params.channelNumber
        ? { catalog: { channelNumber: params.channelNumber } }
        : {}),
    },
  });

  const totalOrders = orders.length;
  const totalRevenue = orders.reduce((acc, row) => acc + row.totalAmount, 0);
  const totalItemsSold = orders.reduce((acc, row) => acc + row.itemsCount, 0);
  const uniqueBuyers = new Set(orders.map((row) => row.buyerPhone)).size;
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const revenueByDateMap = new Map<string, { date: string; revenue: number; orders: number }>();
  const revenueByCatalogMap = new Map<
    string,
    { catalogId: string; catalogName: string; channelNumber: number; revenue: number; orders: number }
  >();

  for (const order of orders) {
    const dayKey = order.orderedAt.toISOString().slice(0, 10);
    const dayEntry = revenueByDateMap.get(dayKey) || {
      date: dayKey,
      revenue: 0,
      orders: 0,
    };
    dayEntry.revenue += order.totalAmount;
    dayEntry.orders += 1;
    revenueByDateMap.set(dayKey, dayEntry);

    const catEntry = revenueByCatalogMap.get(order.catalogId) || {
      catalogId: order.catalogId,
      catalogName: order.catalog?.name || "Catalog",
      channelNumber: order.catalog?.channelNumber || order.channelNumber,
      revenue: 0,
      orders: 0,
    };
    catEntry.revenue += order.totalAmount;
    catEntry.orders += 1;
    revenueByCatalogMap.set(order.catalogId, catEntry);
  }

  return {
    summary: {
      totalOrders,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalItems: totalItemsCount,
      totalItemsSold,
      uniqueBuyers,
      avgOrderValue: Number(avgOrderValue.toFixed(2)),
    },
    revenueOverTime: Array.from(revenueByDateMap.values()),
    revenueByCatalog: Array.from(revenueByCatalogMap.values()),
    recentOrders: orders.slice(-25).reverse(),
  };
}