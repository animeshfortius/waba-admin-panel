import { NextResponse } from "next/server";
import { resolveMetaToken } from "@/lib/meta-token";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phoneId = String(body?.phoneId || body?.phoneNumberId || "").trim();
    const token = resolveMetaToken(body?.accessToken);

    if (!phoneId) {
      return NextResponse.json(
        { success: false, error: "Phone ID missing" },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/deregister`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await res.json();
    if (!res.ok || data?.error) {
      return NextResponse.json(
        { success: false, error: data?.error?.message || "Deregister failed", details: data?.error || null },
        { status: res.status || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Number deregistered successfully",
      data,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Deregister error" },
      { status: 500 }
    );
  }
}