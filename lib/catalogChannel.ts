import { prisma } from "@/lib/prisma";

export async function getUserChannelsOrdered(userId: string) {
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    throw new Error("Account is inactive or not found.");
  }

  const user = await prisma.user.findUnique({
    where: { id: cleanUserId },
    select: {
      id: true,
      role: true,
      accountActive: true,
      maxAccountsLimit: true,
      allowExtraAccountsOverride: true,
    },
  });

  if (!user || !user.accountActive) {
    throw new Error("Account is inactive or not found.");
  }

  const accounts = await prisma.wabaAccount.findMany({
    where: { userId: cleanUserId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });

  return { user, accounts };
}

export async function resolveChannelForUser(
  userId: string,
  channelNumber = 1
) {
  const { user, accounts } = await getUserChannelsOrdered(userId);

  if (accounts.length === 0) {
    throw new Error("No WhatsApp Business channel linked to this account.");
  }

  const normalizedChannelNo =
    Number.isFinite(channelNumber) && channelNumber >= 1
      ? Math.floor(channelNumber)
      : 1;

  const wabaAccount = accounts[normalizedChannelNo - 1];

  if (!wabaAccount) {
    throw new Error(
      `Channel #${normalizedChannelNo} is not configured for this account (${accounts.length} active channel(s) found).`
    );
  }

  return {
    user,
    channelNumber: normalizedChannelNo,
    totalChannels: accounts.length,
    wabaAccount,
    allChannels: accounts.map((acc, idx) => ({
      channelNumber: idx + 1,
      id: acc.id,
      wabaId: acc.wabaId,
      phoneNumberId: acc.phoneNumberId,
      displayPhone: acc.displayPhone,
      displayName: acc.displayName,
      isDefault: acc.isDefault,
      status: acc.status,
    })),
  };
}

export async function ensureCatalogForChannel(params: {
  userId: string;
  channelNumber?: number;
  catalogId?: string;
  name?: string;
  currency?: string;
  metaCatalogId?: string;
}) {
  const cleanUserId = String(params.userId || "").trim();
  const resolved = await resolveChannelForUser(
    cleanUserId,
    params.channelNumber ?? 1
  );

  const requestedCatalogId = String(params.catalogId || "").trim();
  const requestedMetaCatalogId = String(params.metaCatalogId || "").trim();
  const normalizedCurrency =
    String(params.currency || "INR").trim().toUpperCase() || "INR";

  if (requestedCatalogId) {
    const existingById = await prisma.catalog.findFirst({
      where: {
        userId: cleanUserId,
        OR: [{ id: requestedCatalogId }, { metaCatalogId: requestedCatalogId }],
      },
    });
    if (!existingById) {
      throw new Error("Selected catalog does not belong to this account.");
    }

    if (
      requestedMetaCatalogId &&
      (!existingById.metaCatalogId || !existingById.isConnected)
    ) {
      const updated = await prisma.catalog.update({
        where: { id: existingById.id },
        data: {
          metaCatalogId: existingById.metaCatalogId || requestedMetaCatalogId,
          isConnected: true,
        },
      });
      return { ...resolved, catalog: updated };
    }

    return { ...resolved, catalog: existingById };
  }

  const existingForChannel = await prisma.catalog.findFirst({
    where: {
      userId: cleanUserId,
      wabaId: resolved.wabaAccount.wabaId,
      channelNumber: resolved.channelNumber,
      ...(requestedMetaCatalogId
        ? { metaCatalogId: requestedMetaCatalogId }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  if (existingForChannel) {
    if (
      requestedMetaCatalogId &&
      (!existingForChannel.metaCatalogId || !existingForChannel.isConnected)
    ) {
      const updated = await prisma.catalog.update({
        where: { id: existingForChannel.id },
        data: {
          metaCatalogId:
            existingForChannel.metaCatalogId || requestedMetaCatalogId,
          isConnected: true,
        },
      });
      return { ...resolved, catalog: updated };
    }

    return { ...resolved, catalog: existingForChannel };
  }

  const catalogName =
    params.name?.trim() ||
    `${resolved.wabaAccount.displayName || "WABA"} - Channel #${resolved.channelNumber} Catalog`;

  const created = await prisma.catalog.create({
    data: {
      userId: cleanUserId,
      wabaAccountId: resolved.wabaAccount.id,
      wabaId: resolved.wabaAccount.wabaId,
      phoneNumberId: resolved.wabaAccount.phoneNumberId,
      channelNumber: resolved.channelNumber,
      metaCatalogId: requestedMetaCatalogId || null,
      name: catalogName,
      currency: normalizedCurrency,
      isConnected: Boolean(requestedMetaCatalogId),
    },
  });

  return { ...resolved, catalog: created };
}