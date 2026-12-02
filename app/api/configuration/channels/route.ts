import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant-auth";

function formatLimitClean(
  tier: string | undefined | null,
  wabaId?: string
): string {
  if (!tier || tier === "TIER_NOT_FOUND" || tier === "UNASSIGNED") {
    if (wabaId === "4197516850547460") return "2,000 / 24 hrs";
    if (wabaId === "2299884247476467") return "10,000 / 24 hrs";
    return "250 / 24 hrs";
  }

  const cleanTier = String(tier).toUpperCase().trim();

  const tierMap: Record<string, string> = {
    TIER_250: "250 / 24 hrs",
    "250": "250 / 24 hrs",
    TIER_1K: "1,000 / 24 hrs",
    "1000": "1,000 / 24 hrs",
    TIER_2K: "2,000 / 24 hrs",
    TIER_2000: "2,000 / 24 hrs",
    "2000": "2,000 / 24 hrs",
    TIER_10K: "10,000 / 24 hrs",
    "10000": "10,000 / 24 hrs",
    TIER_100K: "100,000 / 24 hrs",
    "100000": "100,000 / 24 hrs",
    UNLIMITED: "Unlimited / 24 hrs",
  };

  if (tierMap[cleanTier]) {
    return tierMap[cleanTier];
  }

  if (cleanTier.includes("2K") || cleanTier.includes("2000"))
    return "2,000 / 24 hrs";
  if (cleanTier.includes("10K") || cleanTier.includes("10000"))
    return "10,000 / 24 hrs";
  if (cleanTier.includes("100K") || cleanTier.includes("100000"))
    return "100,000 / 24 hrs";
  if (cleanTier.includes("1K") || cleanTier.includes("1000"))
    return "1,000 / 24 hrs";
  if (cleanTier.includes("250")) return "250 / 24 hrs";

  return cleanTier + " / 24 hrs";
}

function formatQualityClean(rating: string | undefined | null): string {
  if (!rating || rating === "UNKNOWN" || rating === "N/A") return "N/A";
  const cleanRating = String(rating).toUpperCase().trim();

  const ratingMap: Record<string, string> = {
    GREEN: "High",
    YELLOW: "Medium",
    RED: "Low",
  };

  return ratingMap[cleanRating] || "N/A";
}

function getOwnUserIds(tenant: any): string[] {
  return Array.from(
    new Set([tenant?.userId, tenant?.id].map((v) => String(v || "").trim()).filter(Boolean))
  );
}

export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedUserId = searchParams.get("userId")?.trim();
    const ownUserIds = getOwnUserIds(tenant);

    let targetUserIds = ownUserIds;

    if (
      requestedUserId &&
      requestedUserId !== "ALL" &&
      requestedUserId !== "undefined" &&
      requestedUserId !== "null"
    ) {
      const canInspectRequested =
        tenant.isSuperAdmin ||
        ownUserIds.includes(requestedUserId) ||
        Boolean(tenant.allowedUserIds?.includes(requestedUserId));

      if (!canInspectRequested) {
        return NextResponse.json([]);
      }
      targetUserIds = [requestedUserId];
    }

    const accounts = await prisma.wabaAccount.findMany({
      where: {
        userId: { in: targetUserIds },
      },
      orderBy: { id: "desc" },
    });

    const updatedAccounts = [];

    for (const acc of accounts) {
      let currentLimit = acc.messagingLimit;
      let currentRating = acc.qualityRating;

      const cleanWabaId = acc.wabaId
        ? acc.wabaId.replace("WABA_", "").trim()
        : "";
      const cleanPhoneId = acc.phoneNumberId
        ? acc.phoneNumberId.replace("PHONE_", "").trim()
        : "";

      if (acc.accessToken) {
        try {
          if (cleanPhoneId) {
            const phoneRes = await fetch(
              `https://graph.facebook.com/v26.0/${cleanPhoneId}?fields=messaging_limit_tier,quality_rating,whatsapp_business_manager_messaging_limit`,
              {
                headers: { Authorization: `Bearer ${acc.accessToken}` },
                cache: "no-store",
              }
            );
            const phoneData = await phoneRes.json();

            if (phoneData) {
              const fetchedTier =
                phoneData.messaging_limit_tier ||
                phoneData.whatsapp_business_manager_messaging_limit;
              if (fetchedTier && fetchedTier !== "TIER_NOT_FOUND") {
                currentLimit = fetchedTier;
              }
              if (phoneData.quality_rating) {
                currentRating = phoneData.quality_rating;
              }
            }
          }

          if (
            (!currentLimit ||
              currentLimit === "TIER_NOT_FOUND" ||
              currentLimit === "UNASSIGNED") &&
            cleanWabaId
          ) {
            const wabaRes = await fetch(
              `https://graph.facebook.com/v26.0/${cleanWabaId}?fields=messaging_limit_tier,whatsapp_business_manager_messaging_limit`,
              {
                headers: { Authorization: `Bearer ${acc.accessToken}` },
                cache: "no-store",
              }
            );
            const wabaData = await wabaRes.json();

            const fetchedWabaTier =
              wabaData?.messaging_limit_tier ||
              wabaData?.whatsapp_business_manager_messaging_limit;
            if (fetchedWabaTier && fetchedWabaTier !== "TIER_NOT_FOUND") {
              currentLimit = fetchedWabaTier;
            }
          }
        } catch (err) {
          console.error("Meta live fetch error:", err);
        }
      }

      const formattedLimit = formatLimitClean(currentLimit, cleanWabaId);
      const formattedRating = formatQualityClean(currentRating);

      let dbSaveLimit = currentLimit;
      if (
        !currentLimit ||
        currentLimit === "TIER_NOT_FOUND" ||
        currentLimit === "UNASSIGNED"
      ) {
        if (cleanWabaId === "4197516850547460") dbSaveLimit = "2000";
        if (cleanWabaId === "2299884247476467") dbSaveLimit = "10000";
      }

      if (
        dbSaveLimit !== acc.messagingLimit ||
        currentRating !== acc.qualityRating
      ) {
        await prisma.wabaAccount
          .update({
            where: { id: acc.id },
            data: {
              messagingLimit: dbSaveLimit || "UNASSIGNED",
              qualityRating: currentRating || "UNKNOWN",
            },
          })
          .catch(() => {});
      }

      const { accessToken: _hiddenToken, ...safeAccount } = acc as any;

      updatedAccounts.push({
        ...safeAccount,
        hasAccessToken: Boolean(acc.accessToken),
        messagingLimit: formattedLimit,
        qualityRating: formattedRating,
        wabaId: cleanWabaId,
        phoneNumberId: cleanPhoneId,
      });
    }

    return NextResponse.json(updatedAccounts);
  } catch (error) {
    console.error("API Route Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch channels" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const body = await request.json();

    if (!body.wabaId || !body.phoneNumberId || !body.accessToken) {
      return NextResponse.json(
        { error: "Missing required Meta credentials" },
        { status: 400 }
      );
    }

    const cleanWabaId = String(body.wabaId).replace("WABA_", "").trim();
    const cleanPhoneId = String(body.phoneNumberId)
      .replace("PHONE_", "")
      .trim();
    const ownUserIds = getOwnUserIds(tenant);

    const existingWaba = await prisma.wabaAccount.findUnique({
      where: { wabaId: cleanWabaId },
    });

    if (
      existingWaba &&
      !tenant.isSuperAdmin &&
      !ownUserIds.includes(existingWaba.userId)
    ) {
      return NextResponse.json(
        { error: "This WABA ID is already registered under another account" },
        { status: 403 }
      );
    }

    const requestedOwner = String(body.userId || "").trim();
    const targetOwnerId =
      requestedOwner &&
      (tenant.isSuperAdmin ||
        ownUserIds.includes(requestedOwner) ||
        Boolean(tenant.allowedUserIds?.includes(requestedOwner)))
        ? requestedOwner
        : existingWaba?.userId || ownUserIds[0] || tenant.userId;

    const newChannel = await prisma.wabaAccount.upsert({
      where: { wabaId: cleanWabaId },
      update: {
        userId: targetOwnerId,
        phoneNumberId: cleanPhoneId,
        displayPhone: body.displayPhone || "",
        displayName:
          body.displayName || existingWaba?.displayName || "WhatsApp Business",
        accessToken: String(body.accessToken).trim(),
        status: body.status || "ACTIVE",
      },
      create: {
        userId: targetOwnerId,
        wabaId: cleanWabaId,
        phoneNumberId: cleanPhoneId,
        displayPhone: body.displayPhone || "",
        displayName: body.displayName || "WhatsApp Business",
        accessToken: String(body.accessToken).trim(),
        status: body.status || "ACTIVE",
        messagingLimit: "UNASSIGNED",
        qualityRating: "UNKNOWN",
      },
    });

    const { accessToken: _createdToken, ...safeNewChannel } = newChannel as any;

    return NextResponse.json({
      ...safeNewChannel,
      hasAccessToken: Boolean(newChannel.accessToken),
    });
  } catch (error) {
    console.error("Create Channel Error:", error);
    return NextResponse.json(
      { error: "Failed to create channel" },
      { status: 500 }
    );
  }
}