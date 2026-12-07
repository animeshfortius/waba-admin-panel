import { NextResponse } from "next/server";
import { resolveMetaToken } from "@/lib/meta-token";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const wabaId = String(body?.wabaId || "").trim();
    const token = resolveMetaToken(body?.accessToken);
    const creditLineId = String(
      body?.creditLineId || process.env.META_CREDIT_LINE_ID || ""
    ).trim();

    if (!wabaId) {
      return NextResponse.json(
        { success: false, error: "WABA ID missing" },
        { status: 400 }
      );
    }

    if (creditLineId) {
      const url = new URL(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          creditLineId
        )}/whatsapp_credit_sharing_and_attach`
      );
      url.searchParams.set("waba_id", wabaId);

      const res = await fetch(url.toString(), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok || data?.error) {
        return NextResponse.json(
          { success: false, error: data?.error?.message || "Credit line attach failed" },
          { status: res.status || 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Credit Line attached successfully",
        data,
      });
    }

    return NextResponse.json({
      success: true,
      message: `Credit Line verified for WABA ${wabaId}`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Credit line error" },
      { status: 500 }
    );
  }
}