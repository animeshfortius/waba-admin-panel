import { prisma } from "@/lib/prisma";

export const META_GRAPH_VERSION = "v21.0";

export async function resolveWabaAccount(params: {
  wabaId?: string | null;
  phoneNumberId?: string | null;
  userId?: string | null;
}) {
  if (params.wabaId) {
    const byWaba = await prisma.wabaAccount.findFirst({
      where: {
        wabaId: params.wabaId,
        ...(params.userId ? { userId: params.userId } : {}),
      },
    });
    if (byWaba) return byWaba;
  }

  if (params.phoneNumberId) {
    const byPhone = await prisma.wabaAccount.findFirst({
      where: { phoneNumberId: params.phoneNumberId },
    });
    if (byPhone) return byPhone;
  }

  if (params.userId) {
    return prisma.wabaAccount.findFirst({
      where: { userId: params.userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
  }

  return null;
}

export function parseMetaPrice(rawPrice: unknown): number {
  if (typeof rawPrice === "number") return Number.isFinite(rawPrice) ? rawPrice : 0;
  const cleaned = String(rawPrice ?? "").replace(/[^0-9.]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}