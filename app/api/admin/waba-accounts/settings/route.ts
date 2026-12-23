import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveMetaToken } from "@/lib/meta-token";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

const META_GRAPH_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() || "v21.0";

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const canManageSettings =
      tenant.isSuperAdmin ||
      ["RESELLER", "WHITE_LABEL_RESELLER"].includes(
        String(tenant.role || "").toUpperCase()
      );
    if (!canManageSettings) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Channel settings not allowed" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const phoneId = String(body?.phoneId || body?.phoneNumberId || "")
      .replace(/^PHONE_/i, "")
      .trim();
    const wabaId = String(body?.wabaId || "")
      .replace(/^WABA_/i, "")
      .trim();

    if (!phoneId && !wabaId) {
      return NextResponse.json(
        { success: false, error: "Phone ID or WABA ID required" },
        { status: 400 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const dbAccount = await prisma.wabaAccount.findFirst({
      where: {
        ...ownerWhere,
        OR: [
          ...(phoneId
            ? [{ phoneNumberId: phoneId }, { phoneNumberId: `PHONE_${phoneId}` }]
            : []),
          ...(wabaId ? [{ wabaId }] : []),
        ],
      },
      select: { accessToken: true },
    });

    const token = resolveMetaToken(body?.accessToken, dbAccount?.accessToken);

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Missing valid Meta access token. Update token in channel settings or environment variables.",
        },
        { status: 400 }
      );
    }

    let phoneSettingsData: any = null;
    if (phoneId) {
      const sRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
          phoneId
        )}/settings`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            calling: {
              status: "ENABLED",
            },
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
      phoneSettingsData = await sRes.json().catch(() => ({}));
      if (!sRes.ok || phoneSettingsData?.error) {
        return NextResponse.json(
          {
            success: false,
            error:
              phoneSettingsData?.error?.message ||
              "Failed to apply phone settings",
            details: phoneSettingsData?.error || null,
          },
          { status: sRes.status || 400 }
        );
      }
    }

    let subData: any = null;
    if (wabaId) {
      const subRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
          wabaId
        )}/subscribed_apps`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(20000),
        }
      );
      subData = await subRes.json().catch(() => ({}));
      if (!subRes.ok || subData?.error) {
        return NextResponse.json(
          {
            success: false,
            error:
              subData?.error?.message ||
              "Failed to subscribe WABA webhook app",
            details: subData?.error || null,
            data: { phoneSettings: phoneSettingsData, subscribedApps: subData },
          },
          { status: subRes.status || 400 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Channel settings applied successfully",
      data: { phoneSettings: phoneSettingsData, subscribedApps: subData },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Settings error" },
      { status: 500 }
    );
  }
}