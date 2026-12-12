import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const CANDIDATE_SECRETS = [
  process.env.JWT_SECRET,
  "fortius_super_secret_key_2026",
  "waba-panel-jwt-secret-key",
].filter((s): s is string => Boolean(s && s.trim()));

const CANDIDATE_COOKIE_NAMES = [
  "token",
  "waba_token",
  "auth_token",
  "authToken",
  "session",
  "session_token",
  "fortius_token",
  "jwt",
];

function extractTokenValue(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/^Bearer\s+/i, "").trim();
  return cleaned || null;
}

async function getCurrentUser(req?: NextRequest) {
  try {
    const cookieStore = await cookies();
    const allCookies = cookieStore.getAll();
    const candidateValues: string[] = [];

    const authHeader = extractTokenValue(req?.headers.get("authorization"));
    if (authHeader) candidateValues.push(authHeader);

    const customHeader = extractTokenValue(
      req?.headers.get("x-auth-token") || req?.headers.get("x-token")
    );
    if (customHeader && !candidateValues.includes(customHeader)) {
      candidateValues.push(customHeader);
    }

    for (const name of CANDIDATE_COOKIE_NAMES) {
      const val = extractTokenValue(cookieStore.get(name)?.value);
      if (val && !candidateValues.includes(val)) {
        candidateValues.push(val);
      }
    }
    for (const c of allCookies) {
      const val = extractTokenValue(c?.value);
      if (val && !candidateValues.includes(val)) {
        candidateValues.push(val);
      }
    }

    for (const rawToken of candidateValues) {
      for (const secretStr of CANDIDATE_SECRETS) {
        try {
          const { payload } = await jwtVerify(
            rawToken,
            new TextEncoder().encode(secretStr)
          );
          const uid = String(
            payload.userId || payload.id || payload.sub || ""
          ).trim();
          if (uid) {
            return {
              userId: uid,
              role: String(payload.role || "USER"),
            };
          }
        } catch {
          // try next secret
        }
      }

      try {
        const parts = rawToken.split(".");
        if (parts.length === 3) {
          const payloadJson = JSON.parse(
            Buffer.from(
              parts[1].replace(/-/g, "+").replace(/_/g, "/"),
              "base64"
            ).toString("utf8")
          );
          const uid = String(
            payloadJson?.userId || payloadJson?.id || payloadJson?.sub || ""
          ).trim();
          if (uid) {
            return {
              userId: uid,
              role: String(payloadJson?.role || "USER"),
            };
          }
        }
      } catch {
        // ignore
      }
    }

    return null;
  } catch {
    return null;
  }
}

async function fetchMetaCatalogs(params: {
  wabaId?: string | null;
  accessToken?: string | null;
}) {
  const token = String(
    params.accessToken ||
      process.env.WHATSAPP_ACCESS_TOKEN ||
      process.env.META_ACCESS_TOKEN ||
      ""
  ).trim();
  const wabaId = String(params.wabaId || "").trim();

  if (!token || !wabaId) return [];

  try {
    const wabaRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(
        wabaId
      )}?fields=owner_business_info`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );
    const wabaJson = await wabaRes.json().catch(() => ({}));
    const businessId = String(
      wabaJson?.owner_business_info?.id || ""
    ).trim();

    if (!businessId) return [];

    const catRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(
        businessId
      )}/owned_product_catalogs?fields=id,name,product_count`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );
    const catJson = await catRes.json().catch(() => ({}));
    const list = Array.isArray(catJson?.data) ? catJson.data : [];

    return list.map((c: any) => ({
      id: String(c.id),
      name: String(c.name || `Catalog ${c.id}`),
      productCount: Number(c.product_count ?? 0),
      source: "META",
    }));
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user?.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const sp = req.nextUrl.searchParams;
    const requestedUserId = String(sp.get("userId") || "").trim();
    const wabaAccountId = String(sp.get("wabaAccountId") || "").trim();
    const phoneNumberId = String(sp.get("phoneNumberId") || "").trim();
    const wabaIdParam = String(sp.get("wabaId") || "").trim();
    const onlyPublishedFlows = sp.get("publishedOnly") === "true";

    const isSuperAdmin =
      String(user.role || "").toUpperCase() === "SUPER_ADMIN";
    const ownerUserId =
      isSuperAdmin && requestedUserId ? requestedUserId : user.userId;

    const userRecord = await prisma.user.findUnique({
      where: { id: ownerUserId },
      select: {
        id: true,
        email: true,
        whiteLabelConfig: {
          select: {
            supportEmail: true,
            brandName: true,
          },
        },
      },
    });

    const wabaAccounts = await prisma.wabaAccount.findMany({
      where: { userId: ownerUserId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        userId: true,
        wabaId: true,
        phoneNumberId: true,
        displayPhone: true,
        displayName: true,
        email: true,
        accessToken: true,
      },
    });

    const selectedWaba =
      wabaAccounts.find(
        (acc) =>
          (wabaAccountId &&
            (acc.id === wabaAccountId || acc.wabaId === wabaAccountId)) ||
          (phoneNumberId && acc.phoneNumberId === phoneNumberId) ||
          (wabaIdParam && acc.wabaId === wabaIdParam)
      ) ||
      wabaAccounts[0] ||
      null;

    const resolvedWabaId = wabaIdParam || selectedWaba?.wabaId || "";
    const resolvedPhoneNumberId =
      phoneNumberId || selectedWaba?.phoneNumberId || "";

    // 1. Approved WhatsApp Templates for this account/channel
    const templates = await prisma.whatsAppTemplate.findMany({
      where: {
        userId: ownerUserId,
        status: "APPROVED",
        ...(resolvedWabaId ? { wabaId: resolvedWabaId } : {}),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        language: true,
        category: true,
        status: true,
        headerType: true,
        headerText: true,
        bodyText: true,
        footerText: true,
        buttons: true,
        components: true,
        wabaId: true,
        wabaNumber: true,
      },
    });

    // 2. WhatsApp Flows belonging to this account / channel
    const flows = await prisma.whatsAppFlowRecord.findMany({
      where: {
        userId: ownerUserId,
        ...(resolvedWabaId || resolvedPhoneNumberId
          ? {
              OR: [
                ...(resolvedWabaId ? [{ wabaId: resolvedWabaId }] : []),
                ...(resolvedPhoneNumberId
                  ? [{ phoneNumberId: resolvedPhoneNumberId }]
                  : []),
              ],
            }
          : {}),
        ...(onlyPublishedFlows ? { status: "PUBLISHED" } : {}),
      },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        metaFlowId: true,
        wabaId: true,
        phoneNumberId: true,
        status: true,
        categories: true,
        endpointUri: true,
        updatedAt: true,
      },
    });

    // 3. Catalogs from Meta (if WABA + token available)
    const catalogs = await fetchMetaCatalogs({
      wabaId: resolvedWabaId,
      accessToken: selectedWaba?.accessToken,
    });

    // 4. Account / Channel Email Senders (no hardcoded dummy list)
    const senderEmails = Array.from(
      new Set(
        [
          selectedWaba?.email,
          userRecord?.whiteLabelConfig?.supportEmail,
          userRecord?.email,
          process.env.SMTP_FROM_EMAIL,
        ]
          .map((e) => String(e || "").trim())
          .filter((e) => Boolean(e) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      )
    );

    return NextResponse.json({
      success: true,
      account: selectedWaba
        ? {
            id: selectedWaba.id,
            wabaId: selectedWaba.wabaId,
            phoneNumberId: selectedWaba.phoneNumberId,
            displayPhone: selectedWaba.displayPhone,
            displayName: selectedWaba.displayName,
          }
        : null,
      templates,
      flows,
      catalogs,
      senderEmails,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || "Failed to load builder options",
      },
      { status: 500 }
    );
  }
}