import { prisma } from "@/lib/prisma";

export async function getUserChannelsOrdered(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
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
    where: { userId },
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
  const resolved = await resolveChannelForUser(
    params.userId,
    params.channelNumber ?? 1
  );

  if (params.catalogId) {
    const existingById = await prisma.catalog.findFirst({
      where: {
        id: params.catalogId,
        userId: params.userId,
      },
    });
    if (!existingById) {
      throw new Error("Selected catalog does not belong to this account.");
    }
    return { ...resolved, catalog: existingById };
  }

  const existingForChannel = await prisma.catalog.findFirst({
    where: {
      userId: params.userId,
      wabaId: resolved.wabaAccount.wabaId,
      channelNumber: resolved.channelNumber,
    },
    orderBy: { createdAt: "desc" },
  });

  if (existingForChannel) {
    return { ...resolved, catalog: existingForChannel };
  }

  const catalogName =
    params.name?.trim() ||
    `${resolved.wabaAccount.displayName || "WABA"} - Channel #${resolved.channelNumber} Catalog`;

  const created = await prisma.catalog.create({
    data: {
      userId: params.userId,
      wabaAccountId: resolved.wabaAccount.id,
      wabaId: resolved.wabaAccount.wabaId,
      phoneNumberId: resolved.wabaAccount.phoneNumberId,
      channelNumber: resolved.channelNumber,
      metaCatalogId: params.metaCatalogId || null,
      name: catalogName,
      currency: params.currency || "INR",
      isConnected: Boolean(params.metaCatalogId),
    },
  });

  return { ...resolved, catalog: created };
}