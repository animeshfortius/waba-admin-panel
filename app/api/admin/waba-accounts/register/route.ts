import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";

const META_GRAPH_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() || "v21.0";

type ActorRole =
  | "SUPER_ADMIN"
  | "WHITE_LABEL_RESELLER"
  | "RESELLER"
  | "USER";

function normalizeRole(rawRole?: string | null): ActorRole {
  const upper = String(rawRole || "USER").trim().toUpperCase();
  if (
    upper === "WHITE_LABEL_RESELLER" ||
    upper === "WHITE_LABEL" ||
    upper === "WHITELABEL"
  ) {
    return "WHITE_LABEL_RESELLER";
  }
  if (upper === "RESELLER") return "RESELLER";
  if (upper === "SUPER_ADMIN" || upper === "ADMIN") return "SUPER_ADMIN";
  return "USER";
}

function getJwtSecret(): string | null {
  const secret = process.env.JWT_SECRET?.trim();
  return secret || null;
}

async function getAuthenticatedActor() {
  const secret = getJwtSecret();
  if (!secret) return null;

  const cookieStore = await cookies();
  const token =
    cookieStore.get("token")?.value ||
    cookieStore.get("waba_token")?.value ||
    cookieStore.get("auth_token")?.value;

  if (!token) return null;

  try {
    const decoded: any = jwt.verify(token, secret);
    const actorId = decoded?.userId || decoded?.id || decoded?.sub;
    if (!actorId) return null;

    if (actorId === "emergency-admin-id") {
      return { id: "emergency-admin-id", role: "SUPER_ADMIN" as ActorRole };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: actorId },
      select: { id: true, role: true },
    });

    if (!dbUser) return null;

    return { id: dbUser.id, role: normalizeRole(dbUser.role) };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const isSuperAdmin = actor.role === "SUPER_ADMIN";
    const isReseller =
      actor.role === "RESELLER" || actor.role === "WHITE_LABEL_RESELLER";

    if (!isSuperAdmin && !isReseller) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Channel registration not allowed" },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const wabaNumber = body?.wabaNumber ? String(body.wabaNumber).trim() : "";
    const rawPhoneId = body?.phoneId || body?.phoneNumberId;
    const accessToken = body?.accessToken;
    const pin = String(
      body?.pin || process.env.WHATSAPP_REGISTER_PIN || "654321"
    ).trim();

    if (!rawPhoneId) {
      return NextResponse.json(
        { success: false, error: "Phone ID is required" },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(pin)) {
      return NextResponse.json(
        { success: false, error: "Registration PIN must be a 6-digit number" },
        { status: 400 }
      );
    }

    const cleanPhoneId = String(rawPhoneId).replace(/^PHONE_/i, "").trim();

    // Exact phoneNumberId match first; fallback to displayPhone only if needed
    let account = await prisma.wabaAccount.findFirst({
      where: {
        OR: [
          { phoneNumberId: cleanPhoneId },
          { phoneNumberId: `PHONE_${cleanPhoneId}` },
        ],
      },
      include: {
        user: {
          select: { id: true, role: true, createdById: true },
        },
      },
    });

    if (!account && wabaNumber) {
      account = await prisma.wabaAccount.findFirst({
        where: { displayPhone: wabaNumber },
        include: {
          user: {
            select: { id: true, role: true, createdById: true },
          },
        },
      });
    }

    if (account && !isSuperAdmin) {
      const ownerId = account.userId;
      const ownerRole = normalizeRole(account.user?.role);
      const ownerParentId = account.user?.createdById;

      if (
        ownerRole === "SUPER_ADMIN" ||
        (ownerId !== actor.id && ownerParentId !== actor.id)
      ) {
        return NextResponse.json(
          {
            success: false,
            error: "Forbidden: WABA channel outside your account scope",
          },
          { status: 403 }
        );
      }
    }

    const tokenToUse =
      accessToken ||
      account?.accessToken ||
      process.env.WHATSAPP_SYSTEM_USER_TOKEN ||
      process.env.WHATSAPP_ACCESS_TOKEN ||
      "";

    const cleanToken = String(tokenToUse).replace(/["']/g, "").trim();
    if (!cleanToken || cleanToken.startsWith("mock_token")) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing valid Meta access token for phone registration",
        },
        { status: 400 }
      );
    }

    const metaResponse = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
        cleanPhoneId
      )}/register`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cleanToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          pin,
        }),
        signal: AbortSignal.timeout(20000),
      }
    );

    const metaData = await metaResponse.json().catch(() => ({}));

    if (!metaResponse.ok || metaData?.error) {
      return NextResponse.json(
        {
          success: false,
          error: metaData?.error?.message || "Meta Registration Failed",
          details: metaData?.error || null,
        },
        { status: metaResponse.status || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Number successfully registered with Meta!",
      metaData,
    });
  } catch (error: any) {
    console.error("Meta Register API Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}