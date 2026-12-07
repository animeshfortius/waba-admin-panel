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
          }),
        }
      );
      const sData = await sRes.json();
      if (!sRes.ok || sData?.error) {
        return NextResponse.json(
          { success: false, error: sData?.error?.message || "Failed to apply phone settings" },
          { status: sRes.status || 400 }
        );
      }
    }

    if (wabaId) {
      await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(wabaId)}/subscribed_apps`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Channel settings applied successfully",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Settings error" },
      { status: 500 }
    );
  }
}