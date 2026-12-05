import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchMetaQrCodes, createMetaQrCode } from "@/lib/metaAutomation";
import { getTenantContext } from "@/lib/tenant-auth";

function getDirectUserWhere(tenant: any) {
  const uid = String(tenant?.userId || tenant?.id || "").trim();
  return uid ? { userId: uid } : { id: "__none__" };
}

async function getCurrentUserAccounts(tenant: any) {
  const whereClause = getDirectUserWhere(tenant);
  try {
    return await prisma.wabaAccount.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
    });
  } catch {
    return await prisma.wabaAccount.findMany({
      where: whereClause,
    });
  }
}

async function resolveCurrentUserPhoneCredentials(
  accounts: any[],
  phoneNumberId?: string
) {
  const cleanRequestedPhoneId = String(phoneNumberId || "")
    .replace(/^PHONE_/i, "")
    .trim();

  if (cleanRequestedPhoneId) {
    const matched = accounts.find((a: any) => {
      const cleanAccPhoneId = String(a.phoneNumberId || "")
        .replace(/^PHONE_/i, "")
        .trim();
      return (
        a.phoneNumberId === phoneNumberId ||
        a.phoneNumberId === cleanRequestedPhoneId ||
        cleanAccPhoneId === cleanRequestedPhoneId
      );
    });

    if (!matched) {
      return {
        authorized: false,
        phoneNumberId: "",
        displayPhone: "",
        wabaId: "",
        accessToken: "",
        ownerUserId: null as string | null,
      };
    }

    return {
      authorized: true,
      phoneNumberId: String((matched as any).phoneNumberId || "")
        .replace(/^PHONE_/i, "")
        .trim(),
      displayPhone: String((matched as any).displayPhone || "").trim(),
      wabaId: String((matched as any).wabaId || "").trim(),
      accessToken: String((matched as any).accessToken || "").trim(),
      ownerUserId: (matched as any).userId || null,
    };
  }

  const fallbackAccount = accounts[0] as any;
  return {
    authorized: true,
    phoneNumberId: String(fallbackAccount?.phoneNumberId || "")
      .replace(/^PHONE_/i, "")
      .trim(),
    displayPhone: String(fallbackAccount?.displayPhone || "").trim(),
    wabaId: String(fallbackAccount?.wabaId || "").trim(),
    accessToken: String(fallbackAccount?.accessToken || "").trim(),
    ownerUserId: fallbackAccount?.userId || null,
  };
}

export async function GET(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const phoneParam = searchParams.get("phoneNumberId") || undefined;
    const sync = searchParams.get("sync") === "true";

    const accounts = await getCurrentUserAccounts(tenant);
    const creds = await resolveCurrentUserPhoneCredentials(accounts, phoneParam);

    if (!creds.authorized) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Requested phoneNumberId does not belong to your logged-in account",
        },
        { status: 403 }
      );
    }

    const currentUserId = String(
      (tenant as any)?.userId || (tenant as any)?.id || ""
    );
    const qrOwnerUserId = creds.ownerUserId || currentUserId;
    let metaWarning: string | null = null;

    if (sync && creds.phoneNumberId && creds.accessToken) {
      try {
        const metaQrs = await fetchMetaQrCodes(
          creds.phoneNumberId,
          creds.accessToken
        );
        for (const q of metaQrs || []) {
          if (!q?.code) continue;
          await (prisma.whatsAppQrCode as any).upsert({
            where: { code: String(q.code) },
            update: {
              userId: qrOwnerUserId,
              phoneNumberId: creds.phoneNumberId,
              prefilledText: q.prefilled_message || "",
              qrImageUrl: q.qr_image_url || null,
              deepLinkUrl: q.deep_link_url || null,
              syncedAt: new Date(),
            },
            create: {
              userId: qrOwnerUserId,
              phoneNumberId: creds.phoneNumberId,
              code: String(q.code),
              prefilledText: q.prefilled_message || "",
              qrImageUrl: q.qr_image_url || null,
              deepLinkUrl: q.deep_link_url || null,
              syncedAt: new Date(),
            },
          });
        }
      } catch (syncErr: any) {
        metaWarning = syncErr?.message || "Meta QR sync warning";
      }
    }

    const whereQr: any = { userId: currentUserId };
    if (phoneParam && creds.phoneNumberId) {
      whereQr.phoneNumberId = creds.phoneNumberId;
    }

    let qrCodes: any[] = [];
    try {
      qrCodes = await prisma.whatsAppQrCode.findMany({
        where: whereQr,
        orderBy: { createdAt: "desc" },
      });
    } catch {
      qrCodes = await prisma.whatsAppQrCode.findMany({
        where: whereQr,
      });
    }

    const onboardedChannels = accounts.map((acc: any) => ({
      id: acc.id,
      phoneNumberId: String(acc.phoneNumberId || "")
        .replace(/^PHONE_/i, "")
        .trim(),
      wabaId: String(acc.wabaId || "").trim(),
      displayPhone: String(acc.displayPhone || "").trim(),
      displayName: String(acc.displayName || "").trim(),
    }));

    return NextResponse.json({
      success: true,
      qrCodes,
      onboardedChannels,
      metaWarning,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load QR codes" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { phoneNumberId, prefilledText, generateQrImg = "PNG" } = body || {};

    if (!prefilledText || !String(prefilledText).trim()) {
      return NextResponse.json(
        { success: false, error: "Prefilled message is required" },
        { status: 400 }
      );
    }

    const accounts = await getCurrentUserAccounts(tenant);
    const creds = await resolveCurrentUserPhoneCredentials(accounts, phoneNumberId);

    if (!creds.authorized) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Requested phoneNumberId does not belong to your logged-in account",
        },
        { status: 403 }
      );
    }

    if (!creds.phoneNumberId || !creds.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Phone Number ID or Meta Access Token missing for this account",
        },
        { status: 400 }
      );
    }

    const imgFormat = generateQrImg === "SVG" ? "SVG" : "PNG";
    const cleanText = String(prefilledText).trim();
    const currentUserId = String(
      (tenant as any)?.userId || (tenant as any)?.id || ""
    );

    let created: any = null;
    let metaWarning: string | null = null;

    try {
      created = await createMetaQrCode({
        phoneNumberId: creds.phoneNumberId,
        accessToken: creds.accessToken,
        prefilledMessage: cleanText,
        generateQrImage: imgFormat,
      });
    } catch (metaErr: any) {
      metaWarning = metaErr?.message || "Meta QR endpoint error";
    }

    const waPhoneDigits = creds.displayPhone.replace(/\D/g, "");
    const fallbackNumber = waPhoneDigits || creds.phoneNumberId;
    const deepLink =
      created?.deep_link_url ||
      `https://wa.me/${fallbackNumber}?text=${encodeURIComponent(cleanText)}`;

    const qrImageUrl =
      created?.qr_image_url ||
      `https://api.qrserver.com/v1/create-qr-code/?size=300x300&format=${imgFormat.toLowerCase()}&data=${encodeURIComponent(
        deepLink
      )}`;

    const saved = await (prisma.whatsAppQrCode as any).create({
      data: {
        userId: creds.ownerUserId || currentUserId,
        phoneNumberId: creds.phoneNumberId,
        code: created?.code ? String(created.code) : `QR_${Date.now()}`,
        prefilledText: cleanText,
        generateQrImg: imgFormat,
        qrImageUrl,
        deepLinkUrl: deepLink,
      },
    });

    return NextResponse.json({
      success: true,
      qrCode: saved,
      metaWarning,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to create QR code" },
      { status: 500 }
    );
  }
}