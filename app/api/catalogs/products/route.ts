import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const search = req.nextUrl.search || "";
    const cookie = req.headers.get("cookie") || "";
    const origin = req.nextUrl.origin;

    let res = await fetch(`${origin}/api/catalogs/items${search}`, {
      method: "GET",
      headers: { cookie },
      cache: "no-store",
    });

    let data = await res.json().catch(() => null);

    if (!res.ok) {
      const sep = search ? "&" : "?";
      res = await fetch(
        `${origin}/api/catalogs${search}${sep}mode=products`,
        {
          method: "GET",
          headers: { cookie },
          cache: "no-store",
        }
      );
      data = await res.json().catch(() => ({}));
    }

    const rawItems = Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.products)
      ? data.products
      : [];

    const products = rawItems.map((p: any, idx: number) => ({
      id: String(p?.id || p?._id || idx + 1),
      retailerId: String(
        p?.retailerId ||
          p?.retailer_id ||
          p?.contentId ||
          p?.id ||
          `SKU_${idx + 1}`
      ),
      title: String(p?.title || p?.name || `Item #${idx + 1}`),
      name: String(p?.title || p?.name || `Item #${idx + 1}`),
      price: p?.salePrice ?? p?.price ?? "",
      imageUrl: p?.imageUrl || p?.image_url || "",
    }));

    return NextResponse.json(
      {
        success: res.ok,
        products,
        items: rawItems,
      },
      { status: res.ok ? 200 : res.status }
    );
  } catch (error) {
    console.error("GET /api/catalogs/products proxy error:", error);
    return NextResponse.json(
      { success: false, products: [], items: [], error: "Proxy failed" },
      { status: 500 }
    );
  }
}