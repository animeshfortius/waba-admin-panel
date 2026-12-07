import { NextResponse } from "next/server";
import { resolveMetaToken } from "@/lib/meta-token";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phoneId = String(body?.phoneId || body?.phoneNumberId || "").trim();
    const wabaId = String(body?.wabaId || "").trim();
    const token = resolveMetaToken(body?.accessToken);

    if (!phoneId && !wabaId) {
      return NextResponse.json(
        { success: false, error: "Phone ID or WABA ID required" },
        { status: 400 }
      );
    }

    let phoneInfo: any = null;
    if (phoneId) {
      const pRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          phoneId
        )}?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      phoneInfo = await pRes.json();
      if (!pRes.ok || phoneInfo?.error) {
        return NextResponse.json(
          { success: false, error: phoneInfo?.error?.message || "Failed to fetch phone details" },
          { status: pRes.status || 400 }
        );
      }
    }

    let wabaInfo: any = null;
    if (wabaId) {
      const wRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          wabaId
        )}?fields=id,name,currency,message_template_namespace,owner_business_info`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      wabaInfo = await wRes.json();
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