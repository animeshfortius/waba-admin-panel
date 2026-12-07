import { NextResponse } from "next/server";
import { resolveMetaToken } from "@/lib/meta-token";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const phoneId = String(body?.phoneId || body?.phoneNumberId || "")
      .replace("PHONE_", "")
      .trim();
    const wabaId = String(body?.wabaId || "").trim();
    const token = resolveMetaToken(body?.accessToken);

    if (!phoneId && !wabaId) {
      return NextResponse.json(
        { success: false, error: "Phone ID or WABA ID required" },
        { status: 400 }
      );
    }

    let phoneSettingsData: any = null;
    if (phoneId) {
      const sRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/settings`,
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
        `https://graph.facebook.com/v21.0/${encodeURIComponent(wabaId)}/subscribed_apps`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      subData = await subRes.json().catch(() => ({}));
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