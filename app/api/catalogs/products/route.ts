import { NextRequest, NextResponse } from "next/server";
import { GET as getCatalogItems } from "@/app/api/catalogs/items/route";
import { GET as getCatalogs } from "@/app/api/catalogs/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    let res: NextResponse<any> = await getCatalogItems(req);
    let data: any = await res.json().catch(() => null);

    if (!res.ok) {
      const fallbackUrl = new URL(req.url);
      fallbackUrl.pathname = "/api/catalogs";
      fallbackUrl.searchParams.set("mode", "products");

      const fallbackReq = new NextRequest(fallbackUrl.toString(), {
        method: "GET",
        headers: req.headers,
      });

      const fallbackRes: NextResponse<any> = await getCatalogs(fallbackReq);
      res = fallbackRes;
      data = await fallbackRes.json().catch(() => ({}));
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
        error: res.ok ? undefined : data?.error || "Failed to load products",
      },
      { status: res.ok ? 200 : res.status }
    );
  } catch (error: any) {
    console.error("GET /api/catalogs/products error:", error);
    return NextResponse.json(
      {
        success: false,
        products: [],
        items: [],
        error: error?.message || "Failed to load catalog products",
      },
      { status: 500 }
    );
  }
}