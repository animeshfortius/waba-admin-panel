import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION
  ? process.env.META_GRAPH_API_VERSION
  : "v21.0";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawWabaId = searchParams.get("wabaId");
    const rawUserId = searchParams.get("userId");
    const wabaId = (rawWabaId ? rawWabaId : "").trim();
    const userId = (rawUserId ? rawUserId : "").trim();

    const catalogs: Array<{
      id: string;
      name: string;
      productCount?: number;
      wabaId?: string;
      source?: string;
    }> = [];

    let accessToken = process.env.META_SYSTEM_USER_TOKEN
      ? process.env.META_SYSTEM_USER_TOKEN
      : "";
    let businessId = process.env.META_BUSINESS_ID
      ? process.env.META_BUSINESS_ID
      : "";

    try {
      const dbAny = prisma as any;
      if (
        dbAny &&
        dbAny.wabaAccount &&
        typeof dbAny.wabaAccount.findFirst === "function"
      ) {
        const whereClause: Record<string, string> = {};
        if (wabaId) whereClause.wabaId = wabaId;
        if (userId) whereClause.userId = userId;

        const account = await dbAny.wabaAccount.findFirst({
          where: whereClause,
        });
        if (account) {
          if (account.accessToken) accessToken = account.accessToken;
          if (account.businessId) businessId = account.businessId;
        }
      }
    } catch (dbErr) {
      console.warn("Catalogs DB lookup skipped:", dbErr);
    }

    if (accessToken && wabaId) {
      try {
        const wabaCatalogRes = await fetch(
          `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
            wabaId
          )}/product_catalogs?fields=id,name,product_count&access_token=${encodeURIComponent(
            accessToken
          )}`,
          { cache: "no-store" }
        );

        if (wabaCatalogRes.ok) {
          const wabaCatalogJson = await wabaCatalogRes.json();
          if (wabaCatalogJson && Array.isArray(wabaCatalogJson.data)) {
            for (const item of wabaCatalogJson.data) {
              if (item && item.id) {
                catalogs.push({
                  id: String(item.id),
                  name: String(item.name ? item.name : `Catalog ${item.id}`),
                  productCount:
                    typeof item.product_count === "number"
                      ? item.product_count
                      : undefined,
                  wabaId,
                  source: "meta_waba",
                });
              }
            }
          }
        }
      } catch (graphErr) {
        console.warn("Meta WABA product_catalogs fetch failed:", graphErr);
      }
    }

    if (catalogs.length === 0 && accessToken && businessId) {
      try {
        const bizCatalogRes = await fetch(
          `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
            businessId
          )}/owned_product_catalogs?fields=id,name,product_count&access_token=${encodeURIComponent(
            accessToken
          )}`,
          { cache: "no-store" }
        );

        if (bizCatalogRes.ok) {
          const bizCatalogJson = await bizCatalogRes.json();
          if (bizCatalogJson && Array.isArray(bizCatalogJson.data)) {
            for (const item of bizCatalogJson.data) {
              if (item && item.id) {
                catalogs.push({
                  id: String(item.id),
                  name: String(item.name ? item.name : `Catalog ${item.id}`),
                  productCount:
                    typeof item.product_count === "number"
                      ? item.product_count
                      : undefined,
                  wabaId: wabaId ? wabaId : undefined,
                  source: "meta_business",
                });
              }
            }
          }
        }
      } catch (bizErr) {
        console.warn(
          "Meta business owned_product_catalogs fetch failed:",
          bizErr
        );
      }
    }

    const uniqueCatalogs = Array.from(
      new Map(catalogs.map((c) => [c.id, c])).values()
    );

    return NextResponse.json({
      success: true,
      catalogs: uniqueCatalogs,
    });
  } catch (error) {
    console.error("GET /api/catalogs error:", error);
    return NextResponse.json(
      {
        success: false,
        catalogs: [],
        error: "Failed to load connected catalogues",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawId = body ? (body.catalogId ? body.catalogId : body.id) : "";
    const catalogId = String(rawId ? rawId : "").trim();
    const name = String(body && body.name ? body.name : "").trim();
    const wabaId = String(body && body.wabaId ? body.wabaId : "").trim();

    if (!catalogId && !name) {
      return NextResponse.json(
        {
          success: false,
          error: "Please provide catalogId or catalog name",
        },
        { status: 400 }
      );
    }

    const resolvedId = catalogId
      ? catalogId
      : name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const resolvedName = name ? name : `Catalog (${resolvedId})`;

    return NextResponse.json({
      success: true,
      catalog: {
        id: resolvedId,
        name: resolvedName,
        wabaId: wabaId ? wabaId : null,
      },
    });
  } catch (error) {
    console.error("POST /api/catalogs error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to process catalogue request",
      },
      { status: 500 }
    );
  }
}