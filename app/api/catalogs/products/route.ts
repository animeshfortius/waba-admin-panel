import { NextRequest, NextResponse } from "next/server";
import { GET as getCatalogItems } from "@/app/api/catalogs/items/route";
import { GET as getCatalogs } from "@/app/api/catalogs/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readJsonSafe(res: Response): Promise<any> {
  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const catalogId = (req.nextUrl.searchParams.get("catalogId") || "").trim();

    let res: NextResponse<any> = await getCatalogItems(req);
    let data: any = await readJsonSafe(res);

    if (!res.ok) {
      const fallbackUrl = new URL(req.url);
      fallbackUrl.pathname = "/api/catalogs";
      fallbackUrl.searchParams.set("mode", "products");

      const fallbackReq = new NextRequest(fallbackUrl.toString(), {
        method: "GET",
        headers: new Headers(req.headers),
      });

      const fallbackRes: NextResponse<any> = await getCatalogs(fallbackReq);
      res = fallbackRes;
      data = await readJsonSafe(fallbackRes);
    }

    const rawItems: any[] = Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.products)
      ? data.products
      : Array.isArray(data?.data)
      ? data.data
      : [];

    const filteredItems = catalogId
      ? rawItems.filter((p: any) => {
          const itemCatalogId = String(
            p?.catalogId ?? p?.catalog_id ?? p?.metaCatalogId ?? ""
          ).trim();
          return !itemCatalogId || itemCatalogId === catalogId;
        })
      : rawItems;

    const products = filteredItems.map((p: any, idx: number) => ({
      id: String(p?.id || p?._id || idx + 1),
      retailerId: String(
        p?.retailerId ||
          p?.retailer_id ||
          p?.sku ||
          p?.contentId ||
          p?.id ||
          `SKU_${idx + 1}`
      ),
      title: String(p?.title || p?.name || p?.productName || `Item #${idx + 1}`),
      name: String(p?.name || p?.title || p?.productName || `Item #${idx + 1}`),
      price: p?.salePrice ?? p?.price ?? "",
      imageUrl: p?.imageUrl || p?.image_url || p?.image || "",
    }));

    const status =
      typeof res?.status === "number" && res.status >= 200 && res.status < 600
        ? res.status
        : 200;

    return NextResponse.json(
      {
        success: res.ok,
        products,
        items: filteredItems,
        error: res.ok ? undefined : data?.error || "Failed to load products",
      },
      { status }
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