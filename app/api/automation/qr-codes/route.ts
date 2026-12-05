import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchMetaQrCodes, createMetaQrCode } from "@/lib/metaAutomation";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

async function getScopedAccounts(ownerWhere: Record<string, any>) {
  try {
    return await prisma.wabaAccount.findMany({
      where: ownerWhere,
      orderBy: { createdAt: "desc" },
    });
  } catch {
    return await prisma.wabaAccount.findMany({
      where: ownerWhere,
    });
  }
}

async function resolveScopedPhoneCredentials(
  accounts: any[],
  phoneNumberId?: string
) {
  const cleanRequestedPhoneId = String(phoneNumberId || "")
    .replace("PHONE_", "")
    .trim();

  if (cleanRequestedPhoneId) {
    const matched = accounts.find((a: any) => {
      const cleanAccPhoneId = String(a.phoneNumberId || "")
        .replace("PHONE_", "")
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
        wabaId: "",
        accessToken: "",
        ownerUserId: null as string | null,
      };
    }

    return {
      authorized: true,
      phoneNumberId: String((matched as any).phoneNumberId || "")
        .replace("PHONE_", "")
        .trim(),
      wabaId: String((matched as any).wabaId || "").trim(),
      accessToken: String((matched as any).accessToken || "").trim(),
      ownerUserId: (matched as any).userId || null,
    };
  }

  const fallbackAccount = accounts[0] as any;
  return {
    authorized: true,
    phoneNumberId: String(fallbackAccount?.phoneNumberId || "")
      .replace("PHONE_", "")
      .trim(),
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

    const ownerWhere = getOwnerWhere(tenant);
    const accounts = await getScopedAccounts(ownerWhere);
    const creds = await resolveScopedPhoneCredentials(accounts, phoneParam);

    if (!creds.authorized) {
      return NextResponse.json(
        {
          success: false,
          error: "Requested phoneNumberId does not belong to your account",
        },
        { status: 403 }
      );
    }

    const qrOwnerUserId = creds.ownerUserId || tenant.userId;

    if (sync && creds.phoneNumberId && creds.accessToken) {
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
    }

    const andConditions: any[] = [ownerWhere];
    if (phoneParam && creds.phoneNumberId) {
      andConditions.push({ phoneNumberId: creds.phoneNumberId });
    }

    let qrCodes: any[] = [];
    try {
      qrCodes = await prisma.whatsAppQrCode.findMany({
        where: { AND: andConditions },
        orderBy: { createdAt: "desc" },
      });
    } catch {
      qrCodes = await prisma.whatsAppQrCode.findMany({
        where: { AND: andConditions },
      });
    }

    const onboardedChannels = accounts.map((acc: any) => ({
      id: acc.id,
      phoneNumberId: String(acc.phoneNumberId || "")
        .replace("PHONE_", "")
        .trim(),
      wabaId: String(acc.wabaId || "").trim(),
      displayPhone: String(acc.displayPhone || "").trim(),
      displayName: String(acc.displayName || "").trim(),
    }));

    return NextResponse.json({
      success: true,
      qrCodes,
      onboardedChannels,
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

    const ownerWhere = getOwnerWhere(tenant);
    const accounts = await getScopedAccounts(ownerWhere);
    const creds = await resolveScopedPhoneCredentials(accounts, phoneNumberId);

    if (!creds.authorized) {
      return NextResponse.json(
        {
          success: false,
          error: "Requested phoneNumberId does not belong to your account",
        },
        { status: 403 }
      );
    }

    if (!creds.phoneNumberId || !creds.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "Phone Number ID or Meta Access Token missing",
        },
        { status: 400 }
      );
    }

    const imgFormat = generateQrImg === "SVG" ? "SVG" : "PNG";
    const cleanText = String(prefilledText).trim();

    const created = await createMetaQrCode({
      phoneNumberId: creds.phoneNumberId,
      accessToken: creds.accessToken,
      prefilledMessage: cleanText,
      generateQrImage: imgFormat,
    });

    const deepLink =
      created?.deep_link_url ||
      `https://wa.me/${creds.phoneNumberId}?text=${encodeURIComponent(
        cleanText
      )}`;

    const saved = await (prisma.whatsAppQrCode as any).create({
      data: {
        userId: creds.ownerUserId || tenant.userId,
        phoneNumberId: creds.phoneNumberId,
        code: created?.code ? String(created.code) : `QR_${Date.now()}`,
        prefilledText: cleanText,
        generateQrImg: imgFormat,
        qrImageUrl: created?.qr_image_url || null,
        deepLinkUrl: deepLink,
      },
    });

    return NextResponse.json({ success: true, qrCode: saved });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to create QR code" },
      { status: 500 }
    );
  }
}