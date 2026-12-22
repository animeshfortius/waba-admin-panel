import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const raw = req.cookies.get("meta_discovered_catalogs")?.value;
  if (!raw) {
    return NextResponse.json({
      success: true,
      businesses: [],
      catalogs: [],
    });
  }

  try {
    const decoded = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    return NextResponse.json({
      success: true,
      businesses: Array.isArray(decoded?.businesses) ? decoded.businesses : [],
      catalogs: Array.isArray(decoded?.catalogs) ? decoded.catalogs : [],
    });
  } catch {
    return NextResponse.json({
      success: true,
      businesses: [],
      catalogs: [],
    });
  }
}