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

    let phoneInfo: any = null;
    if (phoneId) {
      const pRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
          phoneId
        )}?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(20000),
        }
      );
      phoneInfo = await pRes.json().catch(() => ({}));
      if (!pRes.ok || phoneInfo?.error) {
        return NextResponse.json(
          {
            success: false,
            error:
              phoneInfo?.error?.message || "Failed to fetch phone details",
            details: phoneInfo?.error || null,
          },
          { status: pRes.status || 400 }
        );
      }
    }

    let wabaInfo: any = null;
    if (wabaId) {
      const wRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
          wabaId
        )}?fields=id,name,currency,message_template_namespace,owner_business_info`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(20000),
        }
      );
      wabaInfo = await wRes.json().catch(() => ({}));
      if (!wRes.ok || wabaInfo?.error) {
        return NextResponse.json(
          {
            success: false,
            error: wabaInfo?.error?.message || "Failed to fetch WABA details",
            details: wabaInfo?.error || null,
          },
          { status: wRes.status || 400 }
        );
      }
    }

    const details = {
      displayName: phoneInfo?.verified_name || wabaInfo?.name || "",
      wabaNumber: phoneInfo?.display_phone_number || "",
      phoneId: phoneInfo?.id || phoneId,
      wabaId: wabaInfo?.id || wabaId,
      businessId: wabaInfo?.owner_business_info?.id || "",
      businessName: wabaInfo?.owner_business_info?.name || "",
      qualityRating: phoneInfo?.quality_rating || "",
    };

    return NextResponse.json({
      success: true,
      message: "Details fetched",
      details,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Details error" },
      { status: 500 }
    );
  }
}