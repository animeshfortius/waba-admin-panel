const GRAPH_API_VERSION = process.env.META_GRAPH_VERSION || "v22.0";

export interface ParsedCatalogRow {
  retailerId: string;
  title: string;
  description?: string;
  link?: string;
  imageUrl?: string;
  price: number;
  salePrice?: number | null;
  condition?: string;
  availability?: string;
  status?: string;
  brand?: string;
  contentId?: string;
  color?: string;
  gender?: string;
  material?: string;
  pattern?: string;
  size?: string;
}

export function parseCatalogCsvOrTsv(rawContent: string): ParsedCatalogRow[] {
  const lines = rawContent
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  const headers = lines[0]
    .split(delimiter)
    .map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));

  const rows: ParsedCatalogRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ""));
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = cols[idx] ?? "";
    });

    const title = record.title || record.name || "";
    if (!title) continue;

    const rawPrice = (record.price || "0").replace(/[^0-9.]/g, "");
    const parsedPrice = Number(rawPrice);
    const rawSalePrice = (record.sale_price || record.saleprice || "").replace(
      /[^0-9.]/g,
      ""
    );

    const retailerId =
      record.id ||
      record.retailer_id ||
      record.content_id ||
      record.sku ||
      `SKU_${Date.now()}_${i}`;

    rows.push({
      retailerId,
      title,
      description: record.description || undefined,
      link: record.link || record.url || undefined,
      imageUrl: record.image_link || record.image_url || record.media || undefined,
      price: Number.isNaN(parsedPrice) ? 0 : parsedPrice,
      salePrice:
        rawSalePrice && !Number.isNaN(Number(rawSalePrice))
          ? Number(rawSalePrice)
          : null,
      condition: record.condition || "new",
      availability: record.availability || "in stock",
      status: record.status || "active",
      brand: record.brand || undefined,
      contentId: record.content_id || retailerId,
      color: record.color || undefined,
      gender: record.gender || undefined,
      material: record.material || undefined,
      pattern: record.pattern || undefined,
      size: record.size || undefined,
    });
  }

  return rows;
}

export async function fetchMetaCatalogsForWaba(params: {
  wabaId: string;
  accessToken: string;
}) {
  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
    params.wabaId
  )}/product_catalogs?fields=id,name,vertical`;

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
    },
    cache: "no-store",
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(
      json?.error?.message || "Failed to fetch product catalogs from Meta."
    );
  }

  return Array.isArray(json?.data) ? json.data : [];
}

export async function syncItemsToMetaCatalog(params: {
  metaCatalogId: string;
  accessToken: string;
  currency: string;
  items: ParsedCatalogRow[];
  method?: "UPDATE" | "DELETE";
}) {
  const requests = params.items.map((item) => {
    const reqMethod =
      params.method === "DELETE" || item.status === "archived"
        ? "DELETE"
        : "UPDATE";

    if (reqMethod === "DELETE") {
      return {
        method: "DELETE",
        data: {
          id: item.retailerId,
        },
      };
    }

    const effectiveAmount =
      item.salePrice !== null && item.salePrice !== undefined && item.salePrice > 0
        ? item.salePrice
        : item.price;

    return {
      method: "UPDATE",
      data: {
        id: item.retailerId,
        title: item.title,
        description: item.description || item.title,
        ...(item.link ? { link: item.link } : {}),
        ...(item.imageUrl ? { image_link: item.imageUrl } : {}),
        condition: item.condition || "new",
        availability: item.availability || "in stock",
        price: `${Math.round(effectiveAmount * 100)} ${params.currency || "INR"}`,
        ...(item.brand ? { brand: item.brand } : {}),
        ...(item.color ? { color: item.color } : {}),
        ...(item.gender ? { gender: item.gender } : {}),
        ...(item.material ? { material: item.material } : {}),
        ...(item.pattern ? { pattern: item.pattern } : {}),
        ...(item.size ? { size: item.size } : {}),
      },
    };
  });

  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
    params.metaCatalogId
  )}/batch`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      allow_upsert: true,
      requests,
    }),
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(
      json?.error?.message || "Meta Catalog batch sync failed."
    );
  }

  return json;
}